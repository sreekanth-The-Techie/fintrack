const { pool } = require("../config/db");

// Get all recurring transactions for the logged-in user.
const getRecurringTransactions = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.execute(
      `SELECT
          rt.id,
          rt.user_id,
          rt.account_id,
          rt.category_id,
          rt.title,
          rt.amount,
          rt.type,
          rt.frequency,
          rt.start_date,
          rt.end_date,
          rt.next_run_date,
          rt.last_generated_date,
          rt.description,
          rt.status,
          rt.created_at,
          a.account_name,
          c.name AS category_name
       FROM recurring_transactions rt
       LEFT JOIN accounts a
          ON rt.account_id = a.id
       LEFT JOIN categories c
          ON rt.category_id = c.id
       WHERE rt.user_id = ?
       ORDER BY rt.created_at DESC`,
      [userId],
    );

    return res.status(200).json({
      success: true,
      count: rows.length,
      recurringTransactions: rows,
    });
  } catch (error) {
    console.error("Get recurring transactions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve recurring transactions.",
    });
  }
};

// Create a new recurring transaction schedule.
const createRecurringTransaction = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      account_id,
      category_id,
      title,
      amount,
      type,
      frequency,
      start_date,
      end_date,
      description,
    } = req.body;

    // Validate required fields.
    if (
      !account_id ||
      !category_id ||
      !title ||
      amount === undefined ||
      amount === null ||
      !type ||
      !frequency ||
      !start_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields.",
      });
    }

    // Validate transaction type.
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Transaction type must be income or expense.",
      });
    }

    // Validate recurring frequency.
    if (!["daily", "weekly", "monthly", "yearly"].includes(frequency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recurring frequency.",
      });
    }

    // Validate title and amount.
    const parsedAmount = Number(amount);

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 150 ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > 9999999999.99
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid title and positive amount.",
      });
    }

    // Validate date format (YYYY-MM-DD).
    const isValidDate = (date) => {
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
      }

      const parsed = new Date(`${date}T00:00:00.000Z`);

      return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date
      );
    };

    if (!isValidDate(start_date)) {
      return res.status(400).json({
        success: false,
        message: "Start date must be a valid date in YYYY-MM-DD format.",
      });
    }

    if (end_date && !isValidDate(end_date)) {
      return res.status(400).json({
        success: false,
        message: "End date must be a valid date in YYYY-MM-DD format.",
      });
    }

    if (end_date && end_date < start_date) {
      return res.status(400).json({
        success: false,
        message: "End date cannot be before start date.",
      });
    }

    if (
      description !== undefined &&
      description !== null &&
      (typeof description !== "string" || description.length > 255)
    ) {
      return res.status(400).json({
        success: false,
        message: "Description cannot exceed 255 characters.",
      });
    }

    // Confirm that the selected account belongs to this user.
    const [accounts] = await pool.execute(
      `SELECT id
       FROM accounts
       WHERE id = ? AND user_id = ?`,
      [account_id, userId],
    );

    if (accounts.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    // Confirm that the selected category exists and matches the transaction type.
    const [categories] = await pool.execute(
      `SELECT id
       FROM categories
       WHERE id = ? AND type = ?`,
      [category_id, type],
    );

    if (categories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category for the selected transaction type.",
      });
    }

    // Insert the recurring schedule.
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
          description,
          status
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        userId,
        account_id,
        category_id,
        title.trim(),
        parsedAmount,
        type,
        frequency,
        start_date,
        end_date || null,
        start_date,
        description ? description.trim() : null,
      ],
    );

    // Return the newly created schedule.
    // The categories table column is "name", so alias it as category_name.
    const [newSchedule] = await pool.execute(
      `SELECT
          rt.*,
          a.account_name,
          c.name AS category_name
       FROM recurring_transactions rt
       LEFT JOIN accounts a ON rt.account_id = a.id
       LEFT JOIN categories c ON rt.category_id = c.id
       WHERE rt.id = ? AND rt.user_id = ?`,
      [result.insertId, userId],
    );

    return res.status(201).json({
      success: true,
      message: "Recurring transaction created successfully.",
      recurringTransaction: newSchedule[0],
    });
  } catch (error) {
    // TEMPORARY DEBUGGING: remove the detailed message before production.
    console.error("CREATE RECURRING TRANSACTION ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.sqlMessage || error.message,
    });
  }
};

// Update the status of a recurring transaction.
const updateRecurringStatus = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { status } = req.body;

    // Validate recurring transaction ID.
    if (!/^\d+$/.test(String(id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid recurring transaction ID.",
      });
    }

    // Validate the requested status.
    const allowedStatuses = ["active", "paused", "cancelled"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active, paused or cancelled.",
      });
    }

    // Check whether this schedule belongs to the logged-in user.
    const [existing] = await pool.execute(
      `SELECT id, status
       FROM recurring_transactions
       WHERE id = ? AND user_id = ?`,
      [id, userId],
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Recurring transaction not found.",
      });
    }

    // Do not allow a cancelled schedule to be reactivated.
    if (existing[0].status === "cancelled" && status !== "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled schedules cannot be reactivated.",
      });
    }

    // Update the schedule status.
    await pool.execute(
      `UPDATE recurring_transactions
       SET status = ?
       WHERE id = ? AND user_id = ?`,
      [status, id, userId],
    );

    return res.status(200).json({
      success: true,
      message: `Recurring transaction ${status} successfully.`,
    });
  } catch (error) {
    console.error("Update recurring status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update recurring transaction status.",
    });
  }
};

// Export controller functions for the routes.
module.exports = {
  getRecurringTransactions,
  createRecurringTransaction,
  updateRecurringStatus,
};
