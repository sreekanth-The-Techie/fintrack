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

// Get all recurring transactions for the logged-in user.
const getRecurringTransactions = async (req, res) => {
  try {
    const [schedules] = await pool.execute(
      `SELECT
        r.id,
        r.account_id,
        r.category_id,
        r.title,
        r.amount,
        r.type,
        r.frequency,
        r.start_date,
        r.end_date,
        r.next_run_date,
        r.last_generated_date,
        r.description,
        r.status,
        a.account_name,
        c.name AS category_name
       FROM recurring_transactions r
       INNER JOIN accounts a ON a.id = r.account_id
       INNER JOIN categories c ON c.id = r.category_id
       WHERE r.user_id = ?
       ORDER BY r.next_run_date ASC, r.id DESC`,
      [req.user.id],
    );

    return res.status(200).json({
      success: true,
      count: schedules.length,
      recurringTransactions: schedules,
    });
  } catch (error) {
    console.error("Get recurring transactions error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch recurring transactions.",
    });
  }
};

// Create a recurring transaction schedule.
const createRecurringTransaction = async (req, res) => {
  try {
    const {
      title,
      amount,
      type,
      category_id,
      account_id,
      frequency,
      start_date,
      end_date,
      description,
    } = req.body;

    if (
      !title ||
      amount === undefined ||
      !type ||
      !category_id ||
      !account_id ||
      !frequency ||
      !start_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required recurring transaction details.",
      });
    }

    const normalizedTitle = String(title).trim();
    const numericAmount = Number(amount);
    const numericCategoryId = Number(category_id);
    const numericAccountId = Number(account_id);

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
        message: "Please provide a valid amount.",
      });
    }

    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Type must be income or expense.",
      });
    }

    if (!["daily", "weekly", "monthly", "yearly"].includes(frequency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recurring frequency.",
      });
    }

    if (
      !Number.isSafeInteger(numericCategoryId) ||
      numericCategoryId <= 0 ||
      !Number.isSafeInteger(numericAccountId) ||
      numericAccountId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid category or account.",
      });
    }

    if (!isValidDate(start_date)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid start date.",
      });
    }

    if (end_date && (!isValidDate(end_date) || end_date < start_date)) {
      return res.status(400).json({
        success: false,
        message: "End date cannot be before the start date.",
      });
    }

    // Verify account ownership.
    const [accounts] = await pool.execute(
      "SELECT id FROM accounts WHERE id = ? AND user_id = ?",
      [numericAccountId, req.user.id],
    );

    if (accounts.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Selected account does not belong to your user account.",
      });
    }

    // Verify category and transaction type.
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

    // Insert recurring schedule.
    const [result] = await pool.execute(
      `INSERT INTO recurring_transactions (
        user_id,
        account_id,
        category_id,
        title,
        amount,
        type,
        frequency,
        start_date,
        end_date,
        next_run_date,
        description
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        numericAccountId,
        numericCategoryId,
        normalizedTitle,
        numericAmount,
        type,
        frequency,
        start_date,
        end_date || null,
        start_date,
        description ? String(description).trim().slice(0, 255) : null,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Recurring transaction created successfully.",
      recurringTransactionId: result.insertId,
    });
  } catch (error) {
    console.error("Create recurring transaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create recurring transaction.",
    });
  }
};

// Pause, resume or cancel a recurring schedule.
const updateRecurringStatus = async (req, res) => {
  try {
    const numericId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid recurring transaction ID.",
      });
    }

    if (!["active", "paused", "cancelled"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active, paused or cancelled.",
      });
    }

    const [result] = await pool.execute(
      `UPDATE recurring_transactions
       SET status = ?
       WHERE id = ? AND user_id = ? AND status <> 'completed'`,
      [status, numericId, req.user.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Recurring transaction not found or already completed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Recurring transaction ${status} successfully.`,
    });
  } catch (error) {
    console.error("Update recurring status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update recurring transaction.",
    });
  }
};

module.exports = {
  getRecurringTransactions,
  createRecurringTransaction,
  updateRecurringStatus,
};
