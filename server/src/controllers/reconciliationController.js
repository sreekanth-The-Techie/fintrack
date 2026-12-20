const { pool } = require("../config/db");

// Calculate the current balance for an account.
const getSystemBalance = async (accountId, userId) => {
  const [rows] = await pool.query(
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
        ), 0)
      AS current_balance
    FROM accounts a
    WHERE a.id = ? AND a.user_id = ?
    `,
    [accountId, userId],
  );

  return rows.length ? Number(rows[0].current_balance) : null;
};

// Get reconciliation history for the logged-in user.
const getReconciliations = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      `
      SELECT
        r.id,
        r.account_id,
        a.account_name,
        r.statement_balance,
        r.system_balance,
        r.difference,
        r.statement_date,
        r.notes,
        r.created_at
      FROM account_reconciliations r
      INNER JOIN accounts a ON r.account_id = a.id
      WHERE r.user_id = ?
      ORDER BY r.statement_date DESC, r.id DESC
      `,
      [userId],
    );

    return res.status(200).json({
      success: true,
      count: rows.length,
      reconciliations: rows,
    });
  } catch (error) {
    console.error("GET RECONCILIATIONS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve reconciliation history.",
    });
  }
};

// Compare the statement balance with the current FinTrack balance.
const createReconciliation = async (req, res) => {
  try {
    const userId = req.user.id;

    const { account_id, statement_balance, statement_date, notes } = req.body;

    // Validate the account ID.
    const accountId = Number(account_id);

    if (!Number.isInteger(accountId) || accountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid account.",
      });
    }

    // Validate the statement balance.
    const statementBalance = Number(statement_balance);

    if (
      statement_balance === undefined ||
      statement_balance === null ||
      statement_balance === "" ||
      !Number.isFinite(statementBalance) ||
      Math.abs(statementBalance) > 9999999999.99
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid statement balance.",
      });
    }

    // Validate the statement date.
    if (
      !statement_date ||
      !/^\d{4}-\d{2}-\d{2}$/.test(statement_date) ||
      Number.isNaN(Date.parse(`${statement_date}T00:00:00Z`)) ||
      new Date(`${statement_date}T00:00:00Z`).toISOString().slice(0, 10) !==
        statement_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid statement date in YYYY-MM-DD format.",
      });
    }

    // Validate the optional notes.
    if (notes !== undefined && notes !== null && typeof notes !== "string") {
      return res.status(400).json({
        success: false,
        message: "Notes must be text.",
      });
    }

    if (notes && notes.length > 255) {
      return res.status(400).json({
        success: false,
        message: "Notes cannot exceed 255 characters.",
      });
    }

    // Check that the account belongs to the logged-in user.
    const [accounts] = await pool.query(
      "SELECT id FROM accounts WHERE id = ? AND user_id = ?",
      [accountId, userId],
    );

    if (!accounts.length) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    // Calculate the current system balance.
    const systemBalance = await getSystemBalance(accountId, userId);

    if (systemBalance === null) {
      return res.status(404).json({
        success: false,
        message: "Unable to calculate account balance.",
      });
    }

    // Calculate the difference: statement balance minus system balance.
    const difference = Number((statementBalance - systemBalance).toFixed(2));

    // Save the reconciliation record.
    const [result] = await pool.query(
      `
      INSERT INTO account_reconciliations (
        user_id,
        account_id,
        statement_balance,
        system_balance,
        difference,
        statement_date,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      [
        userId,
        accountId,
        statementBalance,
        systemBalance,
        difference,
        statement_date,
        notes ? notes.trim() : null,
      ],
    );

    // Return the saved reconciliation.
    const [savedRows] = await pool.query(
      `
      SELECT
        r.id,
        r.account_id,
        a.account_name,
        r.statement_balance,
        r.system_balance,
        r.difference,
        r.statement_date,
        r.notes,
        r.created_at
      FROM account_reconciliations r
      INNER JOIN accounts a ON r.account_id = a.id
      WHERE r.id = ? AND r.user_id = ?
      `,
      [result.insertId, userId],
    );

    return res.status(201).json({
      success: true,
      message: "Account reconciliation completed successfully.",
      reconciliation: savedRows[0],
    });
  } catch (error) {
    console.error("CREATE RECONCILIATION ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create account reconciliation.",
    });
  }
};

module.exports = {
  getReconciliations,
  createReconciliation,
};
