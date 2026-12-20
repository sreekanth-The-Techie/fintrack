const { pool } = require("../config/db");

// Get all transfers belonging to the logged-in user.
const getTransfers = async (req, res) => {
  try {
    const userId = req.user.id;

    const [transfers] = await pool.query(
      `
      SELECT
        t.id,
        t.from_account_id,
        t.to_account_id,
        t.amount,
        t.transfer_date,
        t.description,
        t.created_at,
        fa.account_name AS from_account_name,
        ta.account_name AS to_account_name
      FROM account_transfers t
      INNER JOIN accounts fa
        ON t.from_account_id = fa.id
      INNER JOIN accounts ta
        ON t.to_account_id = ta.id
      WHERE t.user_id = ?
      ORDER BY t.transfer_date DESC, t.id DESC
      `,
      [userId],
    );

    return res.status(200).json({
      success: true,
      count: transfers.length,
      data: transfers,
    });
  } catch (error) {
    console.error("Get transfers error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch transfers.",
    });
  }
};

// Create a transfer between two accounts.
const createTransfer = async (req, res) => {
  let connection;

  try {
    const userId = req.user.id;

    const {
      from_account_id,
      to_account_id,
      amount,
      transfer_date,
      description,
    } = req.body;

    const fromId = Number(from_account_id);
    const toId = Number(to_account_id);
    const transferAmount = Number(amount);

    // Validate account IDs.
    if (
      !Number.isInteger(fromId) ||
      fromId <= 0 ||
      !Number.isInteger(toId) ||
      toId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid source and destination accounts are required.",
      });
    }

    // Prevent transferring money to the same account.
    if (fromId === toId) {
      return res.status(400).json({
        success: false,
        message: "Source and destination accounts cannot be the same.",
      });
    }

    // Validate transfer amount.
    if (
      !Number.isFinite(transferAmount) ||
      transferAmount <= 0 ||
      transferAmount > 9999999999
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid positive transfer amount.",
      });
    }

    // Validate optional description.
    if (
      description !== undefined &&
      description !== null &&
      (typeof description !== "string" || description.length > 255)
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must not exceed 255 characters.",
      });
    }

    // Validate optional transfer date in YYYY-MM-DD format.
    let finalTransferDate = new Date().toISOString().slice(0, 10);

    if (transfer_date) {
      if (
        typeof transfer_date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(transfer_date)
      ) {
        return res.status(400).json({
          success: false,
          message: "Transfer date must use YYYY-MM-DD format.",
        });
      }

      const parsedDate = new Date(`${transfer_date}T00:00:00.000Z`);

      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== transfer_date
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid transfer date.",
        });
      }

      finalTransferDate = transfer_date;
    }

    // Get a dedicated database connection.
    connection = await pool.getConnection();

    // Start a database transaction.
    await connection.beginTransaction();

    // Lock both accounts in ascending ID order.
    // This helps prevent concurrent transfers from overspending.
    const [accounts] = await connection.query(
      `
      SELECT
        id,
        user_id,
        account_name,
        opening_balance
      FROM accounts
      WHERE user_id = ?
        AND id IN (?, ?)
      ORDER BY id
      FOR UPDATE
      `,
      [userId, fromId, toId],
    );

    // Verify that both accounts belong to the logged-in user.
    if (accounts.length !== 2) {
      await connection.rollback();

      return res.status(403).json({
        success: false,
        message: "One or both selected accounts do not belong to you.",
      });
    }

    const sourceAccount = accounts.find(
      (account) => Number(account.id) === fromId,
    );

    if (!sourceAccount) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Source account not found.",
      });
    }

    // Calculate source account balance.
    const [balanceRows] = await connection.query(
      `
      SELECT
        a.opening_balance
        + COALESCE((
            SELECT SUM(t.amount)
            FROM transactions t
            WHERE t.account_id = a.id
              AND t.user_id = a.user_id
              AND t.type = 'income'
          ), 0)
        - COALESCE((
            SELECT SUM(t.amount)
            FROM transactions t
            WHERE t.account_id = a.id
              AND t.user_id = a.user_id
              AND t.type = 'expense'
          ), 0)
        + COALESCE((
            SELECT SUM(at.amount)
            FROM account_transfers at
            WHERE at.to_account_id = a.id
              AND at.user_id = a.user_id
          ), 0)
        - COALESCE((
            SELECT SUM(at.amount)
            FROM account_transfers at
            WHERE at.from_account_id = a.id
              AND at.user_id = a.user_id
          ), 0) AS current_balance
      FROM accounts a
      WHERE a.id = ?
        AND a.user_id = ?
      `,
      [fromId, userId],
    );

    const currentBalance = Number(balanceRows[0].current_balance);

    // Do not allow transfers greater than the available balance.
    if (transferAmount > currentBalance) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Insufficient account balance.",
        current_balance: currentBalance,
      });
    }

    // Insert the transfer record.
    // The account balance is calculated from this record.
    const [result] = await connection.query(
      `
      INSERT INTO account_transfers (
        user_id,
        from_account_id,
        to_account_id,
        amount,
        transfer_date,
        description
      )
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        userId,
        fromId,
        toId,
        transferAmount,
        `${finalTransferDate} 00:00:00`,
        description?.trim() || null,
      ],
    );

    // Commit the transfer.
    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Money transferred successfully.",
      transfer: {
        id: result.insertId,
        from_account_id: fromId,
        to_account_id: toId,
        amount: transferAmount,
        transfer_date: finalTransferDate,
        description: description?.trim() || null,
      },
    });
  } catch (error) {
    // Roll back unsuccessful database operations.
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Transfer rollback error:", rollbackError);
      }
    }

    console.error("Create transfer error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to complete transfer.",
    });
  } finally {
    // Always release the database connection.
    if (connection) {
      connection.release();
    }
  }
};

// Get one transfer by ID.
const getTransferById = async (req, res) => {
  try {
    const userId = req.user.id;
    const transferId = Number(req.params.id);

    if (!Number.isInteger(transferId) || transferId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid transfer ID.",
      });
    }

    const [transfers] = await pool.query(
      `
      SELECT
        t.id,
        t.from_account_id,
        t.to_account_id,
        t.amount,
        t.transfer_date,
        t.description,
        t.created_at,
        fa.account_name AS from_account_name,
        ta.account_name AS to_account_name
      FROM account_transfers t
      INNER JOIN accounts fa
        ON t.from_account_id = fa.id
      INNER JOIN accounts ta
        ON t.to_account_id = ta.id
      WHERE t.id = ?
        AND t.user_id = ?
      `,
      [transferId, userId],
    );

    if (transfers.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transfer not found.",
      });
    }

    return res.status(200).json({
      success: true,
      transfer: transfers[0],
    });
  } catch (error) {
    console.error("Get transfer by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch transfer.",
    });
  }
};

// Export all transfer controller functions.
module.exports = {
  getTransfers,
  createTransfer,
  getTransferById,
};
