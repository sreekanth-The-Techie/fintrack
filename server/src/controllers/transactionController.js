const { pool } = require("../config/db");

// Get all transactions belonging to the logged-in user.
const getTransactions = async (req, res) => {
  try {
    const [transactions] = await pool.execute(
      `SELECT
        t.id,
        t.title,
        t.amount,
        t.type,
        t.transaction_date,
        t.description,
        t.category_id,
        c.name AS category_name
       FROM transactions t
       INNER JOIN categories c ON t.category_id = c.id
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
    console.error("Get transactions error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch transactions.",
    });
  }
};

// Create a new transaction.
const createTransaction = async (req, res) => {
  try {
    const { title, amount, type, category_id, transaction_date, description } =
      req.body;

    // Validate required fields.
    if (
      !title ||
      amount === undefined ||
      !type ||
      !category_id ||
      !transaction_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required transaction details.",
      });
    }

    // Validate transaction type.
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Transaction type must be income or expense.",
      });
    }

    // Validate amount.
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than zero.",
      });
    }

    // Validate title.
    const normalizedTitle = String(title).trim();

    if (!normalizedTitle || normalizedTitle.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Title must contain between 1 and 150 characters.",
      });
    }

    // Validate the date format.
    if (
      typeof transaction_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(transaction_date)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction date.",
      });
    }

    const parsedDate = new Date(`${transaction_date}T00:00:00Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== transaction_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction date.",
      });
    }

    // Confirm that the selected category matches the transaction type.
    const [categories] = await pool.execute(
      "SELECT id FROM categories WHERE id = ? AND type = ?",
      [category_id, type],
    );

    if (categories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category for this transaction type.",
      });
    }

    // Insert the transaction using the authenticated user's ID.
    const [result] = await pool.execute(
      `INSERT INTO transactions
       (user_id, category_id, title, amount, type, transaction_date, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        category_id,
        normalizedTitle,
        numericAmount,
        type,
        transaction_date,
        description ? String(description).trim() : null,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Transaction created successfully.",
      transactionId: result.insertId,
    });
  } catch (error) {
    console.error("Create transaction error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create transaction.",
    });
  }
};

// Update an existing transaction belonging to the logged-in user.
const updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;

    const { title, amount, type, category_id, transaction_date, description } =
      req.body;

    if (
      !title ||
      amount === undefined ||
      !type ||
      !category_id ||
      !transaction_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required transaction details.",
      });
    }

    const numericId = Number(id);
    const numericCategoryId = Number(category_id);
    const numericAmount = Number(amount);
    const normalizedTitle = String(title).trim();

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID.",
      });
    }

    if (!Number.isSafeInteger(numericCategoryId) || numericCategoryId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category.",
      });
    }

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      !["income", "expense"].includes(type) ||
      !normalizedTitle ||
      normalizedTitle.length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid transaction details.",
      });
    }

    if (
      typeof transaction_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(transaction_date)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction date.",
      });
    }

    const parsedDate = new Date(`${transaction_date}T00:00:00Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== transaction_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid transaction date.",
      });
    }

    // Check that the transaction belongs to the logged-in user.
    const [existing] = await pool.execute(
      "SELECT id FROM transactions WHERE id = ? AND user_id = ?",
      [numericId, req.user.id],
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found.",
      });
    }

    // Check the category and its type.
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

    // Update only the logged-in user's transaction.
    await pool.execute(
      `UPDATE transactions
       SET title = ?, amount = ?, type = ?, category_id = ?,
           transaction_date = ?, description = ?
       WHERE id = ? AND user_id = ?`,
      [
        normalizedTitle,
        numericAmount,
        type,
        numericCategoryId,
        transaction_date,
        description ? String(description).trim() : null,
        numericId,
        req.user.id,
      ],
    );

    return res.status(200).json({
      success: true,
      message: "Transaction updated successfully.",
    });
  } catch (error) {
    console.error("Update transaction error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update transaction.",
    });
  }
};

// Delete a transaction belonging to the logged-in user.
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
      "DELETE FROM transactions WHERE id = ? AND user_id = ?",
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
    console.error("Delete transaction error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to delete transaction.",
    });
  }
};

module.exports = {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
