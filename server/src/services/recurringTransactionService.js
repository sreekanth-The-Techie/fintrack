const { pool } = require("../config/db");

// Convert MySQL DATE values safely to YYYY-MM-DD.
const toDateString = (value) => {
  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return String(value).slice(0, 10);
};

// Add the next scheduled interval.
const getNextRunDate = (dateString, frequency) => {
  const [year, month, day] = dateString.split("-").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));

  if (frequency === "daily") {
    date.setUTCDate(date.getUTCDate() + 1);
  } else if (frequency === "weekly") {
    date.setUTCDate(date.getUTCDate() + 7);
  } else if (frequency === "monthly") {
    const targetMonth = date.getUTCMonth() + 1;
    const lastDay = new Date(
      Date.UTC(date.getUTCFullYear(), targetMonth + 1, 0),
    ).getUTCDate();

    date.setUTCDate(1);
    date.setUTCMonth(targetMonth);
    date.setUTCDate(Math.min(day, lastDay));
  } else if (frequency === "yearly") {
    const targetYear = date.getUTCFullYear() + 1;
    const targetMonth = date.getUTCMonth();
    const lastDay = new Date(
      Date.UTC(targetYear, targetMonth + 1, 0),
    ).getUTCDate();

    date.setUTCDate(1);
    date.setUTCFullYear(targetYear);
    date.setUTCDate(Math.min(day, lastDay));
  }

  return date.toISOString().slice(0, 10);
};

// Process one recurring schedule safely.
const processSchedule = async (scheduleId, today) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock this schedule to prevent duplicate processing.
    const [schedules] = await connection.execute(
      `SELECT *
       FROM recurring_transactions
       WHERE id = ?
       FOR UPDATE`,
      [scheduleId],
    );

    if (schedules.length === 0) {
      await connection.rollback();
      return;
    }

    const schedule = schedules[0];

    if (schedule.status !== "active") {
      await connection.rollback();
      return;
    }

    let nextDate = toDateString(schedule.next_run_date);
    const endDate = schedule.end_date ? toDateString(schedule.end_date) : null;

    let lastGeneratedDate = schedule.last_generated_date
      ? toDateString(schedule.last_generated_date)
      : null;

    let generatedCount = 0;

    // Generate only dates that are due.
    // Limit catch-up to 100 occurrences per execution.
    while (
      nextDate <= today &&
      (!endDate || nextDate <= endDate) &&
      generatedCount < 100
    ) {
      await connection.execute(
        `INSERT INTO transactions (
          user_id,
          account_id,
          category_id,
          title,
          amount,
          type,
          transaction_date,
          description,
          recurring_transaction_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE id = id`,
        [
          schedule.user_id,
          schedule.account_id,
          schedule.category_id,
          schedule.title,
          schedule.amount,
          schedule.type,
          nextDate,
          schedule.description,
          schedule.id,
        ],
      );

      lastGeneratedDate = nextDate;
      generatedCount += 1;

      nextDate = getNextRunDate(nextDate, schedule.frequency);
    }

    // Mark schedules completed after their end date.
    const completed = endDate && nextDate > endDate;

    await connection.execute(
      `UPDATE recurring_transactions
       SET
         next_run_date = ?,
         last_generated_date = ?,
         status = ?
       WHERE id = ?`,
      [
        nextDate,
        lastGeneratedDate,
        completed ? "completed" : "active",
        schedule.id,
      ],
    );

    await connection.commit();

    if (generatedCount > 0) {
      console.log(
        `Recurring schedule ${schedule.id}: processed ${generatedCount} occurrence(s).`,
      );
    }
  } catch (error) {
    await connection.rollback();
    console.error(`Recurring schedule ${scheduleId} error:`, error);
    throw error;
  } finally {
    connection.release();
  }
};

// Find and process all schedules due today.
const processDueRecurringTransactions = async () => {
  try {
    const today = new Date().toISOString().slice(0, 10);

    const [schedules] = await pool.execute(
      `SELECT id
       FROM recurring_transactions
       WHERE status = 'active'
         AND next_run_date <= ?
       ORDER BY next_run_date ASC`,
      [today],
    );

    for (const schedule of schedules) {
      await processSchedule(schedule.id, today);
    }

    console.log(
      `Recurring transaction job completed. ${schedules.length} schedule(s) checked.`,
    );
  } catch (error) {
    console.error("Recurring transaction job failed:", error);
  }
};

module.exports = {
  getNextRunDate,
  processSchedule,
  processDueRecurringTransactions,
};
