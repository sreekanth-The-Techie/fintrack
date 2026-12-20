const { pool } = require("../config/db");

// Format a date as YYYY-MM-DD using UTC.
const formatDate = (date) => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Calculate the next recurring transaction date.
const getNextRunDate = (currentDate, frequency) => {
  const date = new Date(`${currentDate}T00:00:00.000Z`);

  switch (frequency) {
    case "daily":
      date.setUTCDate(date.getUTCDate() + 1);
      break;

    case "weekly":
      date.setUTCDate(date.getUTCDate() + 7);
      break;

    case "monthly": {
      const originalDay = date.getUTCDate();

      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth() + 1);

      const lastDay = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
      ).getUTCDate();

      date.setUTCDate(Math.min(originalDay, lastDay));
      break;
    }

    case "yearly": {
      const originalMonth = date.getUTCMonth();
      const originalDay = date.getUTCDate();

      date.setUTCDate(1);
      date.setUTCFullYear(date.getUTCFullYear() + 1);
      date.setUTCMonth(originalMonth);

      const lastDay = new Date(
        Date.UTC(date.getUTCFullYear(), originalMonth + 1, 0),
      ).getUTCDate();

      date.setUTCDate(Math.min(originalDay, lastDay));
      break;
    }

    default:
      throw new Error("Unsupported recurring frequency.");
  }

  return formatDate(date);
};

// Generate a transaction for one recurring occurrence.
const generateTransaction = async (connection, schedule, runDate) => {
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
      runDate,
      schedule.description,
      schedule.id,
    ],
  );
};

// Process one recurring schedule.
const processSchedule = async (scheduleId, today) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the schedule to prevent simultaneous processing.
    const [rows] = await connection.execute(
      `SELECT *
       FROM recurring_transactions
       WHERE id = ?
       FOR UPDATE`,
      [scheduleId],
    );

    if (rows.length === 0) {
      await connection.rollback();
      return;
    }

    const schedule = rows[0];

    const nextRunDate = String(schedule.next_run_date).slice(0, 10);

    // Skip schedules that are paused, cancelled or not due.
    if (schedule.status !== "active" || nextRunDate > today) {
      await connection.rollback();
      return;
    }

    let currentRunDate = nextRunDate;
    let lastGeneratedDate = schedule.last_generated_date
      ? String(schedule.last_generated_date).slice(0, 10)
      : null;

    let generatedCount = 0;
    const maximumCatchUpRuns = 100;

    // Generate transactions for all due occurrences.
    while (currentRunDate <= today && generatedCount < maximumCatchUpRuns) {
      // Stop if the schedule has reached its end date.
      if (
        schedule.end_date &&
        currentRunDate > String(schedule.end_date).slice(0, 10)
      ) {
        break;
      }

      await generateTransaction(connection, schedule, currentRunDate);

      lastGeneratedDate = currentRunDate;

      currentRunDate = getNextRunDate(currentRunDate, schedule.frequency);

      generatedCount++;
    }

    // Check whether the recurring schedule has finished.
    let newStatus = schedule.status;

    if (
      schedule.end_date &&
      currentRunDate > String(schedule.end_date).slice(0, 10)
    ) {
      newStatus = "completed";
    }

    // Save the next occurrence date and processing status.
    await connection.execute(
      `UPDATE recurring_transactions
       SET next_run_date = ?,
           last_generated_date = ?,
           status = ?
       WHERE id = ?`,
      [currentRunDate, lastGeneratedDate, newStatus, schedule.id],
    );

    await connection.commit();

    console.log(
      `Recurring schedule ${schedule.id}: ${generatedCount} transaction(s) generated.`,
    );
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

// Process all active recurring schedules that are due.
const processDueRecurringTransactions = async () => {
  const today = new Date().toISOString().slice(0, 10);

  try {
    const [schedules] = await pool.execute(
      `SELECT id
       FROM recurring_transactions
       WHERE status = 'active'
         AND next_run_date <= ?
       ORDER BY next_run_date ASC
       LIMIT 500`,
      [today],
    );

    for (const schedule of schedules) {
      try {
        await processSchedule(schedule.id, today);
      } catch (error) {
        console.error(
          `Failed to process recurring schedule ${schedule.id}:`,
          error.message,
        );
      }
    }

    console.log(
      `Recurring transaction processing completed. Due schedules: ${schedules.length}`,
    );
  } catch (error) {
    console.error("Recurring transaction service error:", error);
  }
};

// Export functions used by server.js and other modules.
module.exports = {
  getNextRunDate,
  processSchedule,
  processDueRecurringTransactions,
};
