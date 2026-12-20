const { pool } = require("../config/db");

// Calculate an account's current balance using transactions and transfers.
const CURRENT_BALANCE_SQL = `
  (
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
  )
`;

// Supported account types.
const ACCOUNT_TYPES = ["cash", "savings", "current", "digital_wallet", "other"];

// Get all accounts belonging to the logged-in user.
const getAccounts = async (req, res) => {
  try {
    const userId = req.user.id;

    const [accounts] = await pool.query(
      `
      SELECT
        a.id,
        a.user_id,
        a.account_name,
        a.account_type,
        a.opening_balance,
        a.created_at,
        ${CURRENT_BALANCE_SQL} AS current_balance
      FROM accounts a
      WHERE a.user_id = ?
      ORDER BY a.id DESC
      `,
      [userId],
    );

    return res.status(200).json({
      success: true,
      count: accounts.length,
      data: accounts,
    });
  } catch (error) {
    console.error("Get accounts error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch accounts.",
    });
  }
};

// Create a new account.
const createAccount = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      account_name,
      account_type = "cash",
      opening_balance = 0,
    } = req.body;

    if (!account_name || !account_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Account name is required.",
      });
    }

    if (!ACCOUNT_TYPES.includes(account_type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type.",
      });
    }

    const balance = Number(opening_balance);

    if (!Number.isFinite(balance) || balance < 0) {
      return res.status(400).json({
        success: false,
        message: "Opening balance must be a valid non-negative number.",
      });
    }

    const [result] = await pool.query(
      `
      INSERT INTO accounts
        (user_id, account_name, account_type, opening_balance)
      VALUES (?, ?, ?, ?)
      `,
      [userId, account_name.trim(), account_type, balance],
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      account: {
        id: result.insertId,
        account_name: account_name.trim(),
        account_type,
        opening_balance: balance,
      },
    });
  } catch (error) {
    console.error("Create account error:", error);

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

// Update an existing account.
const updateAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    const accountId = Number(req.params.id);

    const { account_name, account_type, opening_balance } = req.body;

    if (!Number.isInteger(accountId) || accountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    if (!account_name || !account_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Account name is required.",
      });
    }

    if (!ACCOUNT_TYPES.includes(account_type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type.",
      });
    }

    const balance = Number(opening_balance);

    if (!Number.isFinite(balance) || balance < 0) {
      return res.status(400).json({
        success: false,
        message: "Opening balance must be a valid non-negative number.",
      });
    }

    const [result] = await pool.query(
      `
      UPDATE accounts
      SET
        account_name = ?,
        account_type = ?,
        opening_balance = ?
      WHERE id = ?
        AND user_id = ?
      `,
      [account_name.trim(), account_type, balance, accountId, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Account updated successfully.",
    });
  } catch (error) {
    console.error("Update account error:", error);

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

// Delete an account.
const deleteAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    const accountId = Number(req.params.id);

    if (!Number.isInteger(accountId) || accountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    const [result] = await pool.query(
      `
      DELETE FROM accounts
      WHERE id = ?
        AND user_id = ?
      `,
      [accountId, userId],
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
    console.error("Delete account error:", error);

    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        success: false,
        message:
          "This account is being used by transactions, transfers or recurring schedules. It cannot be deleted.",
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
    const userId = req.user.id;
    const accountId = Number(req.params.id);

    if (!Number.isInteger(accountId) || accountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    const [accounts] = await pool.query(
      `
      SELECT
        a.id,
        a.account_name,
        a.account_type,
        a.opening_balance,
        ${CURRENT_BALANCE_SQL} AS current_balance
      FROM accounts a
      WHERE a.id = ?
        AND a.user_id = ?
      `,
      [accountId, userId],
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
    console.error("Get account balance error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch account balance.",
    });
  }
};

// Export controller functions for accountRoutes.js.
module.exports = {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  getAccountBalance,
};
