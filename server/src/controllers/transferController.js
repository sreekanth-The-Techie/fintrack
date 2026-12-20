const { pool } = require("../config/db");

// Get all transfers for the logged-in user.
const getTransfers = async (req, res) => {
  try {
    const [transfers] = await pool.execute(
      `SELECT
          tr.id,
          tr.amount,
          tr.transfer_date,
          tr.description,
          tr.from_account_id,
          tr.to_account_id,
          source.account_name AS from_account_name,
          destination.account_name AS to_account_name
       FROM account_transfers tr
       INNER JOIN accounts source
          ON source.id = tr.from_account_id
         AND source.user_id = tr.user_id
       INNER JOIN accounts destination
          ON destination.id = tr.to_account_id
         AND destination.user_id = tr.user_id
       WHERE tr.user_id = ?
       ORDER BY tr.transfer_date DESC, tr.id DESC`,
      [req.user.id],
    );

    return res.status(200).json({
      success: true,
      count: transfers.length,
      transfers,
    });
  } catch (error) {
    console.error("Get transfers error:", error.message);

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
    const {
      from_account_id,
      to_account_id,
      amount,
      description,
      transfer_date,
    } = req.body;

    const fromId = Number(from_account_id);
    const toId = Number(to_account_id);
    const transferAmount = Number(amount);
    const userId = req.user.id;

    // Validate account IDs.
    if (
      !Number.isSafeInteger(fromId) ||
      fromId <= 0 ||
      !Number.isSafeInteger(toId) ||
      toId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid source and destination accounts.",
      });
    }

    // Prevent transferring money to the same account.
    if (fromId === toId) {
      return res.status(400).json({
        success: false,
        message: "Source and destination accounts must be different.",
      });
    }

    // Validate the transfer amount.
    if (
      !Number.isFinite(transferAmount) ||
      transferAmount <= 0 ||
      transferAmount >= 10000000000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid transfer amount.",
      });
    }

    // Validate the optional description.
    if (
      description !== undefined &&
      description !== null &&
      (typeof description !== "string" || description.length > 255)
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be 255 characters or fewer.",
      });
    }

    // Validate the optional transfer date.
    let transferDateValue = null;

    if (transfer_date) {
      const parsedDate = new Date(transfer_date);

      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid transfer date.",
        });
      }

      transferDateValue = parsedDate;
    }

    connection = await pool.getConnection();

    await connection.beginTransaction();

    // Lock both accounts to prevent concurrent balance changes.
    const [accounts] = await connection.execute(
      `SELECT id, account_name, opening_balance
       FROM accounts
       WHERE user_id = ?
         AND id IN (?, ?)
       ORDER BY id
       FOR UPDATE`,
      [userId, fromId, toId],
    );

    // Both accounts must belong to the logged-in user.
    if (accounts.length !== 2) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "One or both accounts were not found.",
      });
    }

    // Calculate the source account's available balance.
    // This includes its opening balance, transactions and previous transfers.
    const [balanceRows] = await connection.execute(
      `SELECT
          a.opening_balance
          + COALESCE(
              (
                SELECT SUM(
                  CASE
                    WHEN t.type = 'income' THEN t.amount
                    WHEN t.type = 'expense' THEN -t.amount
                    ELSE 0
                  END
                )
                FROM transactions t
                WHERE t.account_id = a.id
                  AND t.user_id = a.user_id
              ),
              0
            )
          + COALESCE(
              (
                SELECT SUM(tr.amount)
                FROM account_transfers tr
                WHERE tr.to_account_id = a.id
                  AND tr.user_id = a.user_id
              ),
              0
            )
          - COALESCE(
              (
                SELECT SUM(tr.amount)
                FROM account_transfers tr
                WHERE tr.from_account_id = a.id
                  AND tr.user_id = a.user_id
              ),
              0
            ) AS current_balance
       FROM accounts a
       WHERE a.id = ?
         AND a.user_id = ?`,
      [fromId, userId],
    );

    const availableBalance = Number(balanceRows[0].current_balance);

    // Prevent transfers exceeding the available balance.
    if (transferAmount > availableBalance) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Insufficient account balance.",
        available_balance: availableBalance,
      });
    }

    // Save the transfer record.
    const [result] = await connection.execute(
      `INSERT INTO account_transfers
        (
          user_id,
          from_account_id,
          to_account_id,
          amount,
          transfer_date,
          description
        )
       VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?)`,
      [
        userId,
        fromId,
        toId,
        transferAmount,
        transferDateValue,
        description?.trim() || null,
      ],
    );

    // Commit the transfer.
    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Money transferred successfully.",
      transferId: result.insertId,
      amount: transferAmount,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Create transfer error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to complete the transfer.",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// Get one transfer belonging to the logged-in user.
const getTransferById = async (req, res) => {
  try {
    const transferId = Number(req.params.id);

    if (!Number.isSafeInteger(transferId) || transferId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid transfer ID.",
      });
    }

    const [transfers] = await pool.execute(
      `SELECT
          tr.id,
          tr.amount,
          tr.transfer_date,
          tr.description,
          tr.from_account_id,
          tr.to_account_id,
          source.account_name AS from_account_name,
          destination.account_name AS to_account_name
       FROM account_transfers tr
       INNER JOIN accounts source
          ON source.id = tr.from_account_id
         AND source.user_id = tr.user_id
       INNER JOIN accounts destination
          ON destination.id = tr.to_account_id
         AND destination.user_id = tr.user_id
       WHERE tr.id = ?
         AND tr.user_id = ?`,
      [transferId, req.user.id],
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
    console.error("Get transfer error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch transfer.",
    });
  }
};

module.exports = {
  getTransfers,
  createTransfer,
  getTransferById,
};
