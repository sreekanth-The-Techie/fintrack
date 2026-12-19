const { pool } = require("../config/db");

// Validate YYYY-MM format.
const isValidMonth = (month) => {
  return typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
};

// Get the current month using local server date.
const getCurrentMonth = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
};

// Convert YYYY-MM into a date representing the first day.
const monthToDate = (month) => {
  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(Date.UTC(year, monthNumber - 1, 1));
};

// Format a date as YYYY-MM.
const dateToMonth = (date) => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
};

// Get the previous month range.
const getMonthRange = (selectedMonth, numberOfMonths) => {
  const selectedDate = monthToDate(selectedMonth);

  const startDate = new Date(selectedDate);
  startDate.setUTCMonth(startDate.getUTCMonth() - numberOfMonths + 1);

  const endDate = new Date(selectedDate);
  endDate.setUTCMonth(endDate.getUTCMonth() + 1);

  return {
    startMonth: dateToMonth(startDate),
    endMonth: dateToMonth(endDate),
  };
};

// GET ANALYTICS FOR THE LOGGED-IN USER.
const getAnalytics = async (req, res) => {
  try {
    const month = req.query.month || getCurrentMonth();
    const numberOfMonths = Number(req.query.months || 6);

    // Validate selected month.
    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Invalid month. Use YYYY-MM format.",
      });
    }

    // Allow only 3, 6, or 12 months for the trend.
    if (![3, 6, 12].includes(numberOfMonths)) {
      return res.status(400).json({
        success: false,
        message: "Months must be 3, 6, or 12.",
      });
    }

    const userId = req.user.id;
    const monthStart = `${month}-01`;

    // 1. MONTHLY FINANCIAL SUMMARY.
    const [summaryRows] = await pool.execute(
      `SELECT
        COALESCE(
          SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END),
          0
        ) AS total_income,

        COALESCE(
          SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END),
          0
        ) AS total_expenses,

        COUNT(*) AS transaction_count

      FROM transactions

      WHERE user_id = ?
        AND transaction_date >= ?
        AND transaction_date < DATE_ADD(?, INTERVAL 1 MONTH)`,
      [userId, monthStart, monthStart],
    );

    const summary = {
      totalIncome: Number(summaryRows[0].total_income) || 0,
      totalExpenses: Number(summaryRows[0].total_expenses) || 0,
      transactionCount: Number(summaryRows[0].transaction_count) || 0,
    };

    summary.netSavings = summary.totalIncome - summary.totalExpenses;

    // 2. EXPENSE BREAKDOWN BY CATEGORY.
    const [categoryRows] = await pool.execute(
      `SELECT
        COALESCE(c.name, 'Uncategorized') AS category_name,
        COALESCE(SUM(t.amount), 0) AS total_amount

      FROM transactions t

      LEFT JOIN categories c
        ON t.category_id = c.id

      WHERE t.user_id = ?
        AND t.type = 'expense'
        AND t.transaction_date >= ?
        AND t.transaction_date < DATE_ADD(?, INTERVAL 1 MONTH)

      GROUP BY c.id, c.name

      ORDER BY total_amount DESC`,
      [userId, monthStart, monthStart],
    );

    const categoryBreakdown = categoryRows.map((category) => ({
      categoryName: category.category_name,
      totalAmount: Number(category.total_amount) || 0,
    }));

    // 3. MONTHLY INCOME AND EXPENSE TREND.
    const { startMonth, endMonth } = getMonthRange(month, numberOfMonths);

    const startDate = `${startMonth}-01`;
    const endDate = `${endMonth}-01`;

    const [trendRows] = await pool.execute(
      `SELECT
        DATE_FORMAT(transaction_date, '%Y-%m') AS month,

        COALESCE(
          SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END),
          0
        ) AS income,

        COALESCE(
          SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END),
          0
        ) AS expenses

      FROM transactions

      WHERE user_id = ?
        AND transaction_date >= ?
        AND transaction_date < ?

      GROUP BY DATE_FORMAT(transaction_date, '%Y-%m')

      ORDER BY month ASC`,
      [userId, startDate, endDate],
    );

    // Convert database results into a lookup.
    const trendLookup = {};

    trendRows.forEach((row) => {
      trendLookup[row.month] = {
        income: Number(row.income) || 0,
        expenses: Number(row.expenses) || 0,
      };
    });

    // Include months with no transactions as zero.
    const monthlyTrend = [];

    const startDateObject = monthToDate(startMonth);

    for (let index = 0; index < numberOfMonths; index++) {
      const currentDate = new Date(startDateObject);

      currentDate.setUTCMonth(currentDate.getUTCMonth() + index);

      const currentMonth = dateToMonth(currentDate);
      const monthData = trendLookup[currentMonth] || {
        income: 0,
        expenses: 0,
      };

      monthlyTrend.push({
        month: currentMonth,
        income: monthData.income,
        expenses: monthData.expenses,
        savings: monthData.income - monthData.expenses,
      });
    }

    return res.status(200).json({
      success: true,
      selectedMonth: month,
      summary,
      categoryBreakdown,
      monthlyTrend,
    });
  } catch (error) {
    console.error("Get analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch analytics.",
    });
  }
};

module.exports = {
  getAnalytics,
};
