const { pool } = require("../config/db");

// Validate YYYY-MM-DD dates.
const isValidDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

// Find an account belonging to the logged-in user.
const findUserAccount = async (accountId, userId) => {
  const [accounts] = await pool.execute(
    "SELECT id FROM accounts WHERE id = ? AND user_id = ?",
    [accountId, userId],
  );

  return accounts.length > 0;
};

// Get all transactions for the logged-in user.
const getTransactions = async (req, res) => {
  try {
    const [transactions] = await pool.execute(
      `SELECT
        t.id,
        t.user_id,
        t.account_id,
        t.category_id,
        t.title,
        t.amount,
        t.type,
        t.transaction_date,
        t.description,
        t.recurring_transaction_id,
        t.created_at,
        c.name AS category_name,
        a.account_name
      FROM transactions t
      LEFT JOIN categories c ON c.id = t.category_id
      LEFT JOIN accounts a ON a.id = t.account_id
      WHERE t.user_id = ?
      ORDER BY t.transaction_date DESC, t.id DESC`,
      [req.user.id],
    );

    return res.status(200).json({
      success: true,
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error("Get transactions error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch transactions.",
    });
  }
};

// Create a transaction.
const createTransaction = async (req, res) => {
  try {
    const {
      account_id,
      category_id,
      title,
      amount,
      type,
      transaction_date,
      description,
    } = req.body;

    if (
      !category_id ||
      !title ||
      amount === undefined ||
      !type ||
      !transaction_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required transaction details.",
      });
    }

    const normalizedTitle = String(title).trim();
    const numericAmount = Number(amount);
    const numericCategoryId = Number(category_id);

    if (!normalizedTitle || normalizedTitle.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Title must contain between 1 and 150 characters.",
      });
    }

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      numericAmount >= 10000000000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction amount.",
      });
    }

    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Transaction type must be income or expense.",
      });
    }

    if (!Number.isSafeInteger(numericCategoryId) || numericCategoryId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category.",
      });
    }

    if (!isValidDate(transaction_date)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction date.",
      });
    }

    // Use the selected account or the user's default Cash account.
    let numericAccountId = account_id ? Number(account_id) : null;

    if (!numericAccountId) {
      const [cashAccounts] = await pool.execute(
        `SELECT id
         FROM accounts
         WHERE user_id = ? AND account_name = 'Cash'
         LIMIT 1`,
        [req.user.id],
      );

      if (cashAccounts.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No account found. Please create an account first.",
        });
      }

      numericAccountId = cashAccounts[0].id;
    }

    if (!Number.isSafeInteger(numericAccountId) || numericAccountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account.",
      });
    }

    const accountExists = await findUserAccount(numericAccountId, req.user.id);

    if (!accountExists) {
      return res.status(400).json({
        success: false,
        message: "Selected account does not belong to your user account.",
      });
    }

    // Validate category and transaction type.
    const [categories] = await pool.execute(
      "SELECT id FROM categories WHERE id = ? AND type = ?",
      [numericCategoryId, type],
    );

    if (categories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category for this transaction type.",
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO transactions
      (
        user_id,
        account_id,
        category_id,
        title,
        amount,
        type,
        transaction_date,
        description
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        numericAccountId,
        numericCategoryId,
        normalizedTitle,
        numericAmount,
        type,
        transaction_date,
        description ? String(description).trim().slice(0, 255) : null,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Transaction created successfully.",
      transactionId: result.insertId,
    });
  } catch (error) {
    console.error("Create transaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create transaction.",
    });
  }
};

// Update an existing transaction.
const updateTransaction = async (req, res) => {
  try {
    const numericId = Number(req.params.id);

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID.",
      });
    }

    const {
      account_id,
      category_id,
      title,
      amount,
      type,
      transaction_date,
      description,
    } = req.body;

    if (
      !category_id ||
      !title ||
      amount === undefined ||
      !type ||
      !transaction_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required transaction details.",
      });
    }

    const normalizedTitle = String(title).trim();
    const numericAmount = Number(amount);
    const numericCategoryId = Number(category_id);

    if (!normalizedTitle || normalizedTitle.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Title must contain between 1 and 150 characters.",
      });
    }

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      numericAmount >= 10000000000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction amount.",
      });
    }

    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Transaction type must be income or expense.",
      });
    }

    if (!Number.isSafeInteger(numericCategoryId) || numericCategoryId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category.",
      });
    }

    if (!isValidDate(transaction_date)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction date.",
      });
    }

    // Confirm that this transaction belongs to the logged-in user.
    const [existingTransactions] = await pool.execute(
      `SELECT id, account_id
       FROM transactions
       WHERE id = ? AND user_id = ?`,
      [numericId, req.user.id],
    );

    if (existingTransactions.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found.",
      });
    }

    // Preserve the existing account when account_id is not supplied.
    const numericAccountId =
      account_id === undefined || account_id === null || account_id === ""
        ? existingTransactions[0].account_id
        : Number(account_id);

    if (!Number.isSafeInteger(numericAccountId) || numericAccountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid account.",
      });
    }

    const accountExists = await findUserAccount(numericAccountId, req.user.id);

    if (!accountExists) {
      return res.status(400).json({
        success: false,
        message: "Selected account does not belong to your user account.",
      });
    }

    const [categories] = await pool.execute(
      "SELECT id FROM categories WHERE id = ? AND type = ?",
      [numericCategoryId, type],
    );

    if (categories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category for this transaction type.",
      });
    }

    const [result] = await pool.execute(
      `UPDATE transactions
       SET
         account_id = ?,
         category_id = ?,
         title = ?,
         amount = ?,
         type = ?,
         transaction_date = ?,
         description = ?
       WHERE id = ? AND user_id = ?`,
      [
        numericAccountId,
        numericCategoryId,
        normalizedTitle,
        numericAmount,
        type,
        transaction_date,
        description ? String(description).trim().slice(0, 255) : null,
        numericId,
        req.user.id,
      ],
    );

    return res.status(200).json({
      success: true,
      message: "Transaction updated successfully.",
      affectedRows: result.affectedRows,
    });
  } catch (error) {
    console.error("Update transaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update transaction.",
    });
  }
};

// Delete an existing transaction.
const deleteTransaction = async (req, res) => {
  try {
    const numericId = Number(req.params.id);

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID.",
      });
    }

    const [result] = await pool.execute(
      `DELETE FROM transactions
       WHERE id = ? AND user_id = ?`,
      [numericId, req.user.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Transaction deleted successfully.",
    });
  } catch (error) {
    console.error("Delete transaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete transaction.",
    });
  }
};

// Export all transaction controller functions.
module.exports = {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
