const { pool } = require("../config/db");

// Allowed account types.
const ACCOUNT_TYPES = ["cash", "savings", "current", "digital_wallet", "other"];

// Reusable SQL expression for calculating an account's current balance.
const CURRENT_BALANCE_SQL = `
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
    )
`;

// Get all accounts belonging to the logged-in user.
const getAccounts = async (req, res) => {
  try {
    const [accounts] = await pool.execute(
      `SELECT
          a.id,
          a.account_name,
          a.account_type,
          a.opening_balance,
          a.created_at,

          COALESCE(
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
          ) AS transaction_balance,

          COALESCE(
            (
              SELECT SUM(tr.amount)
              FROM account_transfers tr
              WHERE tr.to_account_id = a.id
                AND tr.user_id = a.user_id
            ),
            0
          ) AS transfers_received,

          COALESCE(
            (
              SELECT SUM(tr.amount)
              FROM account_transfers tr
              WHERE tr.from_account_id = a.id
                AND tr.user_id = a.user_id
            ),
            0
          ) AS transfers_sent,

          ${CURRENT_BALANCE_SQL} AS current_balance

       FROM accounts a
       WHERE a.user_id = ?
       ORDER BY a.created_at DESC, a.id DESC`,
      [req.user.id],
    );

    return res.status(200).json({
      success: true,
      count: accounts.length,
      accounts,
    });
  } catch (error) {
    console.error("Get accounts error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch accounts.",
    });
  }
};

// Create a new account.
const createAccount = async (req, res) => {
  try {
    const { account_name, account_type, opening_balance = 0 } = req.body;

    const normalizedName =
      typeof account_name === "string" ? account_name.trim() : "";

    const normalizedType = account_type || "cash";
    const numericBalance = Number(opening_balance);

    if (
      !normalizedName ||
      normalizedName.length > 100 ||
      !ACCOUNT_TYPES.includes(normalizedType) ||
      !Number.isFinite(numericBalance) ||
      Math.abs(numericBalance) >= 10000000000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid account details.",
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO accounts
        (user_id, account_name, account_type, opening_balance)
       VALUES (?, ?, ?, ?)`,
      [req.user.id, normalizedName, normalizedType, numericBalance],
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      accountId: result.insertId,
    });
  } catch (error) {
    console.error("Create account error:", error.message);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "An account with this name already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create account.",
    });
  }
};

// Update an account belonging to the logged-in user.
const updateAccount = async (req, res) => {
  try {
    const numericId = Number(req.params.id);

    const { account_name, account_type, opening_balance } = req.body;

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    const normalizedName =
      typeof account_name === "string" ? account_name.trim() : "";

    const numericBalance = Number(opening_balance);

    if (
      !normalizedName ||
      normalizedName.length > 100 ||
      !ACCOUNT_TYPES.includes(account_type) ||
      opening_balance === undefined ||
      !Number.isFinite(numericBalance) ||
      Math.abs(numericBalance) >= 10000000000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid account details.",
      });
    }

    const [result] = await pool.execute(
      `UPDATE accounts
       SET account_name = ?,
           account_type = ?,
           opening_balance = ?
       WHERE id = ? AND user_id = ?`,
      [normalizedName, account_type, numericBalance, numericId, req.user.id],
    );

    if (result.affectedRows === 0) {
      const [existing] = await pool.execute(
        "SELECT id FROM accounts WHERE id = ? AND user_id = ?",
        [numericId, req.user.id],
      );

      if (existing.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Account not found.",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Account updated successfully.",
    });
  } catch (error) {
    console.error("Update account error:", error.message);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "An account with this name already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update account.",
    });
  }
};

// Delete an account belonging to the logged-in user.
const deleteAccount = async (req, res) => {
  try {
    const numericId = Number(req.params.id);

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    const [result] = await pool.execute(
      `DELETE FROM accounts
       WHERE id = ? AND user_id = ?`,
      [numericId, req.user.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Account deleted successfully.",
    });
  } catch (error) {
    console.error("Delete account error:", error.message);

    if (
      error.code === "ER_ROW_IS_REFERENCED_2" ||
      error.code === "ER_NO_REFERENCED_ROW_2"
    ) {
      return res.status(409).json({
        success: false,
        message:
          "This account is linked to transactions or transfers and cannot be deleted.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to delete account.",
    });
  }
};

// Get the current balance of one account.
const getAccountBalance = async (req, res) => {
  try {
    const numericId = Number(req.params.id);

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    const [accounts] = await pool.execute(
      `SELECT
          a.id,
          a.account_name,
          a.account_type,
          a.opening_balance,

          ${CURRENT_BALANCE_SQL} AS current_balance

       FROM accounts a
       WHERE a.id = ?
         AND a.user_id = ?`,
      [numericId, req.user.id],
    );

    if (accounts.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      account: accounts[0],
    });
  } catch (error) {
    console.error("Get account balance error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch account balance.",
    });
  }
};

module.exports = {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  getAccountBalance,
  ACCOUNT_TYPES,
};
