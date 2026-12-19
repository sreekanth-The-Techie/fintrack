const { pool } = require("../config/db");

// Validate the budget month in YYYY-MM format.
const isValidMonth = (month) => {
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return false;
  }

  return true;
};

// Validate budget amount.
const isValidAmount = (amount) => {
  return (
    amount !== undefined &&
    amount !== null &&
    amount !== "" &&
    Number.isFinite(Number(amount)) &&
    Number(amount) > 0
  );
};

// Check whether the category exists and is an expense category.
const validateExpenseCategory = async (categoryId) => {
  const [categories] = await pool.execute(
    `SELECT id
     FROM categories
     WHERE id = ? AND type = 'expense'`,
    [categoryId],
  );

  return categories.length > 0;
};

// Check for an existing budget with the same category and month.
const checkDuplicateBudget = async (
  userId,
  categoryId,
  budgetMonth,
  excludeId = null,
) => {
  let sql = `
    SELECT id
    FROM budgets
    WHERE user_id = ?
      AND category_id = ?
      AND budget_month = ?
  `;

  const values = [userId, categoryId, `${budgetMonth}-01`];

  if (excludeId !== null) {
    sql += " AND id != ?";
    values.push(excludeId);
  }

  const [existingBudgets] = await pool.execute(sql, values);

  return existingBudgets.length > 0;
};

// GET ALL BUDGETS FOR THE LOGGED-IN USER.
const getBudgets = async (req, res) => {
  try {
    const [budgets] = await pool.execute(
      `SELECT
        b.id,
        b.category_id,
        b.amount,
        DATE_FORMAT(b.budget_month, '%Y-%m') AS budget_month,
        c.name AS category_name,

        COALESCE((
          SELECT SUM(t.amount)
          FROM transactions t
          WHERE t.user_id = b.user_id
            AND t.category_id = b.category_id
            AND t.type = 'expense'
            AND t.transaction_date >= b.budget_month
            AND t.transaction_date <
                DATE_ADD(b.budget_month, INTERVAL 1 MONTH)
        ), 0) AS spent,

        (
          SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
              'id', t2.id,
              'title', t2.title,
              'amount', t2.amount,
              'transaction_date', t2.transaction_date,
              'description', t2.description
            )
          )
          FROM transactions t2
          WHERE t2.user_id = b.user_id
            AND t2.category_id = b.category_id
            AND t2.type = 'expense'
            AND t2.transaction_date >= b.budget_month
            AND t2.transaction_date <
                DATE_ADD(b.budget_month, INTERVAL 1 MONTH)
        ) AS transactions

      FROM budgets b

      INNER JOIN categories c
        ON b.category_id = c.id

      WHERE b.user_id = ?

      ORDER BY b.budget_month DESC, c.name ASC`,
      [req.user.id],
    );

    // Return an empty array when a budget has no transactions.
    const formattedBudgets = budgets.map((budget) => {
      let transactions = budget.transactions;

      if (typeof transactions === "string") {
        try {
          transactions = JSON.parse(transactions);
        } catch {
          transactions = [];
        }
      }

      return {
        ...budget,
        spent: Number(budget.spent) || 0,
        transactions: Array.isArray(transactions) ? transactions : [],
      };
    });

    return res.status(200).json({
      success: true,
      budgets: formattedBudgets,
    });
  } catch (error) {
    console.error("Get budgets error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch budgets.",
    });
  }
};

// CREATE A NEW BUDGET.
const createBudget = async (req, res) => {
  try {
    const { category_id, amount, budget_month } = req.body;

    // Validate required fields.
    if (!category_id || !isValidAmount(amount) || !isValidMonth(budget_month)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid category, amount and budget month.",
      });
    }

    // Validate category.
    const categoryExists = await validateExpenseCategory(category_id);

    if (!categoryExists) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid expense category.",
      });
    }

    // Prevent duplicate budgets.
    const duplicate = await checkDuplicateBudget(
      req.user.id,
      category_id,
      budget_month,
    );

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "A budget already exists for this category and month.",
      });
    }

    // Store the first day of the selected month.
    const databaseMonth = `${budget_month}-01`;

    const [result] = await pool.execute(
      `INSERT INTO budgets
        (user_id, category_id, amount, budget_month)
       VALUES (?, ?, ?, ?)`,
      [req.user.id, category_id, Number(amount), databaseMonth],
    );

    return res.status(201).json({
      success: true,
      message: "Budget created successfully.",
      budgetId: result.insertId,
    });
  } catch (error) {
    console.error("Create budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create budget.",
    });
  }
};

// UPDATE AN EXISTING BUDGET.
const updateBudget = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, amount, budget_month } = req.body;

    // Validate budget ID.
    if (!/^[1-9]\d*$/.test(String(id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid budget ID.",
      });
    }

    // Validate input fields.
    if (!category_id || !isValidAmount(amount) || !isValidMonth(budget_month)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid category, amount and budget month.",
      });
    }

    // Check whether this budget belongs to the logged-in user.
    const [existingBudgets] = await pool.execute(
      `SELECT id
       FROM budgets
       WHERE id = ? AND user_id = ?`,
      [id, req.user.id],
    );

    if (existingBudgets.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Budget not found.",
      });
    }

    // Validate expense category.
    const categoryExists = await validateExpenseCategory(category_id);

    if (!categoryExists) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid expense category.",
      });
    }

    // Prevent duplicate budgets, excluding the current budget.
    const duplicate = await checkDuplicateBudget(
      req.user.id,
      category_id,
      budget_month,
      id,
    );

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Another budget already exists for this category and month.",
      });
    }

    const databaseMonth = `${budget_month}-01`;

    await pool.execute(
      `UPDATE budgets
       SET category_id = ?,
           amount = ?,
           budget_month = ?
       WHERE id = ? AND user_id = ?`,
      [category_id, Number(amount), databaseMonth, id, req.user.id],
    );

    return res.status(200).json({
      success: true,
      message: "Budget updated successfully.",
    });
  } catch (error) {
    console.error("Update budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update budget.",
    });
  }
};

// DELETE A BUDGET.
const deleteBudget = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate budget ID.
    if (!/^[1-9]\d*$/.test(String(id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid budget ID.",
      });
    }

    // Delete only the budget belonging to the logged-in user.
    const [result] = await pool.execute(
      `DELETE FROM budgets
       WHERE id = ? AND user_id = ?`,
      [id, req.user.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Budget not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Budget deleted successfully.",
    });
  } catch (error) {
    console.error("Delete budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete budget.",
    });
  }
};

// EXPORT ALL CONTROLLER FUNCTIONS.
module.exports = {
  getBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
};
