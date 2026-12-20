const { pool } = require("../config/db");
const { parse } = require("csv-parse/sync");

// Validate YYYY-MM-DD dates.
const isValidDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

// Upload and process a bank statement CSV.
const uploadBankStatement = async (req, res) => {
  let connection;

  try {
    const userId = Number(req.user?.id);
    const accountId = Number(req.body?.account_id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid authenticated user.",
      });
    }

    if (!Number.isSafeInteger(accountId) || accountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid account.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a CSV file.",
      });
    }

    // Verify that the account belongs to the logged-in user.
    const [accounts] = await pool.execute(
      "SELECT id FROM accounts WHERE id = ? AND user_id = ?",
      [accountId, userId],
    );

    if (accounts.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Selected account does not belong to you.",
      });
    }

    // Parse CSV.
    const records = parse(req.file.buffer, {
      columns: (headers) =>
        headers.map((header) => header.trim().toLowerCase()),
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: false,
    });

    if (!records.length) {
      return res.status(400).json({
        success: false,
        message: "CSV contains no transactions.",
      });
    }

    const requiredColumns = ["date", "description", "amount", "type"];
    const availableColumns = Object.keys(records[0]);

    const missingColumns = requiredColumns.filter(
      (column) => !availableColumns.includes(column),
    );

    if (missingColumns.length) {
      return res.status(400).json({
        success: false,
        message: `Missing CSV columns: ${missingColumns.join(", ")}`,
      });
    }

    // Validate all CSV records before inserting anything.
    const preparedRows = [];
    const errors = [];

    records.forEach((record, index) => {
      const rowNumber = index + 2;
      const date = String(record.date || "").trim();
      const description = String(record.description || "").trim();
      const amount = Number(String(record.amount || "").replace(/,/g, ""));
      const type = String(record.type || "")
        .trim()
        .toLowerCase();

      if (!isValidDate(date)) {
        errors.push(`Row ${rowNumber}: Invalid date.`);
      }

      if (!description || description.length > 255) {
        errors.push(`Row ${rowNumber}: Invalid description.`);
      }

      if (!Number.isFinite(amount) || amount <= 0 || amount >= 10000000000) {
        errors.push(`Row ${rowNumber}: Invalid amount.`);
      }

      if (!["income", "expense"].includes(type)) {
        errors.push(`Row ${rowNumber}: Invalid transaction type.`);
      }

      if (
        isValidDate(date) &&
        description &&
        description.length <= 255 &&
        Number.isFinite(amount) &&
        amount > 0 &&
        amount < 10000000000 &&
        ["income", "expense"].includes(type)
      ) {
        preparedRows.push({
          date,
          description,
          amount,
          type,
        });
      }
    });

    if (errors.length) {
      return res.status(400).json({
        success: false,
        message: "Please correct the CSV data.",
        errors: errors.slice(0, 30),
        totalErrors: errors.length,
      });
    }

    const dates = preparedRows.map((row) => row.date).sort();

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Create import history.
    const [importResult] = await connection.execute(
      `INSERT INTO bank_statement_imports (
        user_id,
        account_id,
        file_name,
        status,
        total_rows,
        statement_start_date,
        statement_end_date
      )
      VALUES (?, ?, ?, 'processing', ?, ?, ?)`,
      [
        userId,
        accountId,
        req.file.originalname.slice(0, 255),
        preparedRows.length,
        dates[0],
        dates[dates.length - 1],
      ],
    );

    const importId = importResult.insertId;
    const seenRows = new Set();

    let duplicateCount = 0;
    let pendingCount = 0;

    for (const row of preparedRows) {
      const duplicateKey = [
        row.date,
        row.amount.toFixed(2),
        row.type,
        row.description.toLowerCase(),
      ].join("|");

      let matchStatus = "pending";
      let matchedTransactionId = null;

      // Detect duplicates within the uploaded CSV.
      if (seenRows.has(duplicateKey)) {
        matchStatus = "duplicate";
        duplicateCount++;
      } else {
        seenRows.add(duplicateKey);

        // Detect duplicates against existing transactions.
        const [existingTransactions] = await connection.execute(
          `SELECT id
           FROM transactions
           WHERE user_id = ?
             AND account_id = ?
             AND transaction_date = ?
             AND amount = ?
             AND type = ?
             AND LOWER(TRIM(COALESCE(description, title))) = ?
           LIMIT 1`,
          [
            userId,
            accountId,
            row.date,
            row.amount,
            row.type,
            row.description.toLowerCase(),
          ],
        );

        if (existingTransactions.length > 0) {
          matchStatus = "duplicate";
          matchedTransactionId = existingTransactions[0].id;
          duplicateCount++;
        }
      }

      if (matchStatus === "pending") {
        pendingCount++;
      }

      await connection.execute(
        `INSERT INTO bank_statement_rows (
          import_id,
          transaction_date,
          description,
          amount,
          type,
          match_status,
          matched_transaction_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          importId,
          row.date,
          row.description,
          row.amount,
          row.type,
          matchStatus,
          matchedTransactionId,
        ],
      );
    }

    await connection.execute(
      `UPDATE bank_statement_imports
       SET status = 'review',
           duplicate_rows = ?
       WHERE id = ? AND user_id = ?`,
      [duplicateCount, importId, userId],
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message:
        "Bank statement uploaded successfully. Please review the transactions.",
      importId,
      totalRows: preparedRows.length,
      duplicateRows: duplicateCount,
      pendingRows: pendingCount,
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Upload rollback error:", rollbackError);
      }
    }

    console.error("BANK STATEMENT UPLOAD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process the bank statement.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// Get an uploaded statement and its rows for review.
const getBankStatementReview = async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const importId = Number(req.params.importId);

    if (!Number.isSafeInteger(importId) || importId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid import ID.",
      });
    }

    const [imports] = await pool.execute(
      `SELECT
        id,
        account_id,
        file_name,
        status,
        total_rows,
        imported_rows,
        duplicate_rows,
        failed_rows,
        statement_start_date,
        statement_end_date,
        created_at
       FROM bank_statement_imports
       WHERE id = ? AND user_id = ?`,
      [importId, userId],
    );

    if (imports.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Bank statement import not found.",
      });
    }

    const [rows] = await pool.execute(
      `SELECT
        id,
        transaction_date,
        description,
        amount,
        type,
        category_id,
        match_status,
        matched_transaction_id,
        imported_transaction_id,
        error_message
       FROM bank_statement_rows
       WHERE import_id = ?
       ORDER BY transaction_date ASC, id ASC`,
      [importId],
    );

    const [categories] = await pool.execute(
      `SELECT id, name, type
       FROM categories
       ORDER BY type ASC, name ASC`,
    );

    return res.status(200).json({
      success: true,
      import: imports[0],
      rows,
      categories,
    });
  } catch (error) {
    console.error("BANK STATEMENT REVIEW ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve bank statement review.",
    });
  }
};

// Assign a category or ignore a staged row.
const updateBankStatementRow = async (req, res) => {
  let connection;

  try {
    const userId = Number(req.user.id);
    const importId = Number(req.params.importId);
    const rowId = Number(req.params.rowId);
    const { action, category_id } = req.body;

    if (
      !Number.isSafeInteger(importId) ||
      importId <= 0 ||
      !Number.isSafeInteger(rowId) ||
      rowId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid import or row ID.",
      });
    }

    if (!["assign_category", "ignore"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be assign_category or ignore.",
      });
    }

    let numericCategoryId = null;

    if (action === "assign_category") {
      numericCategoryId = Number(category_id);

      if (!Number.isSafeInteger(numericCategoryId) || numericCategoryId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid category.",
        });
      }
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT
        r.id,
        r.type,
        r.match_status,
        i.status AS import_status
       FROM bank_statement_rows r
       INNER JOIN bank_statement_imports i
         ON r.import_id = i.id
       WHERE r.id = ?
         AND r.import_id = ?
         AND i.user_id = ?
       FOR UPDATE`,
      [rowId, importId, userId],
    );

    if (rows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Bank statement row not found.",
      });
    }

    const row = rows[0];

    if (row.import_status !== "review") {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "This import is no longer open for review.",
      });
    }

    if (row.match_status === "imported") {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "This transaction has already been imported.",
      });
    }

    if (action === "ignore") {
      await connection.execute(
        `UPDATE bank_statement_rows
         SET match_status = 'ignored',
             category_id = NULL
         WHERE id = ? AND import_id = ?`,
        [rowId, importId],
      );
    } else {
      if (row.match_status === "duplicate") {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Duplicate rows cannot be categorized. Ignore them instead.",
        });
      }

      const [categories] = await connection.execute(
        `SELECT id
         FROM categories
         WHERE id = ? AND type = ?`,
        [numericCategoryId, row.type],
      );

      if (categories.length === 0) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Invalid category for this transaction type.",
        });
      }

      // Keep categorized rows pending until confirmation.
      await connection.execute(
        `UPDATE bank_statement_rows
         SET category_id = ?,
             match_status = 'pending'
         WHERE id = ? AND import_id = ?`,
        [numericCategoryId, rowId, importId],
      );
    }

    await connection.commit();

    return res.status(200).json({
      success: true,
      message:
        action === "ignore"
          ? "Row ignored successfully."
          : "Category assigned successfully.",
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Row update rollback error:", rollbackError);
      }
    }

    console.error("BANK STATEMENT ROW UPDATE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update the bank statement row.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// Confirm and import reviewed transactions.
const confirmBankStatementImport = async (req, res) => {
  let connection;

  try {
    const userId = Number(req.user.id);
    const importId = Number(req.params.importId);

    if (
      !Number.isSafeInteger(userId) ||
      userId <= 0 ||
      !Number.isSafeInteger(importId) ||
      importId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid user or import ID.",
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock the import to prevent simultaneous confirmations.
    const [imports] = await connection.execute(
      `SELECT id, account_id, status
       FROM bank_statement_imports
       WHERE id = ? AND user_id = ?
       FOR UPDATE`,
      [importId, userId],
    );

    if (imports.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Bank statement import not found.",
      });
    }

    const statementImport = imports[0];

    if (statementImport.status !== "review") {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: `This import cannot be confirmed. Current status: ${statementImport.status}.`,
      });
    }

    // Verify account ownership again before inserting transactions.
    const [accounts] = await connection.execute(
      `SELECT id
       FROM accounts
       WHERE id = ? AND user_id = ?`,
      [statementImport.account_id, userId],
    );

    if (accounts.length === 0) {
      throw new Error(
        "The account associated with this import no longer exists.",
      );
    }

    // Fetch all pending rows, including rows with assigned categories.
    const [rows] = await connection.execute(
      `SELECT
        id,
        transaction_date,
        description,
        amount,
        type,
        category_id
       FROM bank_statement_rows
       WHERE import_id = ?
         AND match_status = 'pending'
       ORDER BY id ASC
       FOR UPDATE`,
      [importId],
    );

    if (rows.length === 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "There are no pending transactions to import.",
      });
    }

    const rowsWithoutCategory = rows
      .filter((row) => !row.category_id)
      .map((row) => row.id);

    if (rowsWithoutCategory.length > 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message:
          "Assign categories to all pending transactions before confirming.",
        rowsWithoutCategory,
      });
    }

    let importedCount = 0;
    let duplicateCount = 0;

    for (const row of rows) {
      // Verify category exists and matches income/expense type.
      const [categories] = await connection.execute(
        `SELECT id
         FROM categories
         WHERE id = ? AND type = ?`,
        [row.category_id, row.type],
      );

      if (categories.length === 0) {
        throw new Error(`Invalid category for statement row ${row.id}.`);
      }

      // Final duplicate check before inserting.
      const [existingTransactions] = await connection.execute(
        `SELECT id
         FROM transactions
         WHERE user_id = ?
           AND account_id = ?
           AND transaction_date = ?
           AND amount = ?
           AND type = ?
           AND LOWER(TRIM(COALESCE(description, title))) = ?
         LIMIT 1`,
        [
          userId,
          statementImport.account_id,
          row.transaction_date,
          row.amount,
          row.type,
          row.description.trim().toLowerCase(),
        ],
      );

      if (existingTransactions.length > 0) {
        await connection.execute(
          `UPDATE bank_statement_rows
           SET match_status = 'duplicate',
               matched_transaction_id = ?
           WHERE id = ? AND import_id = ?`,
          [existingTransactions[0].id, row.id, importId],
        );

        duplicateCount++;
        continue;
      }

      // Insert transaction. Account balance is calculated dynamically
      // from transactions and transfers by accountController.js.
      const [transactionResult] = await connection.execute(
        `INSERT INTO transactions (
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
          userId,
          statementImport.account_id,
          row.category_id,
          row.description,
          row.amount,
          row.type,
          row.transaction_date,
          row.description,
        ],
      );

      // Link the staged row to the created transaction.
      await connection.execute(
        `UPDATE bank_statement_rows
         SET match_status = 'imported',
             imported_transaction_id = ?
         WHERE id = ? AND import_id = ?`,
        [transactionResult.insertId, row.id, importId],
      );

      importedCount++;
    }

    // Recalculate counts from the actual staged row statuses.
    const [counts] = await connection.execute(
      `SELECT
        COALESCE(SUM(match_status = 'imported'), 0) AS imported_rows,
        COALESCE(SUM(match_status = 'duplicate'), 0) AS duplicate_rows,
        COALESCE(SUM(match_status = 'error'), 0) AS failed_rows,
        COALESCE(SUM(match_status = 'ignored'), 0) AS ignored_rows
       FROM bank_statement_rows
       WHERE import_id = ?`,
      [importId],
    );

    const finalCounts = counts[0];

    await connection.execute(
      `UPDATE bank_statement_imports
       SET status = 'completed',
           imported_rows = ?,
           duplicate_rows = ?,
           failed_rows = ?
       WHERE id = ? AND user_id = ?`,
      [
        Number(finalCounts.imported_rows || 0),
        Number(finalCounts.duplicate_rows || 0),
        Number(finalCounts.failed_rows || 0),
        importId,
        userId,
      ],
    );

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: "Bank statement imported successfully.",
      importId,
      importedRows: importedCount,
      duplicateRows: Number(finalCounts.duplicate_rows || 0),
      ignoredRows: Number(finalCounts.ignored_rows || 0),
      failedRows: Number(finalCounts.failed_rows || 0),
      status: "completed",
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Import rollback error:", rollbackError);
      }
    }

    console.error("BANK STATEMENT CONFIRM ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to confirm bank statement import.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// Get import history for the logged-in user.
const getBankStatementImports = async (req, res) => {
  try {
    const userId = Number(req.user.id);

    const [imports] = await pool.execute(
      `SELECT
        bsi.id,
        bsi.file_name,
        bsi.status,
        bsi.total_rows,
        bsi.imported_rows,
        bsi.duplicate_rows,
        bsi.failed_rows,
        bsi.statement_start_date,
        bsi.statement_end_date,
        bsi.created_at,
        a.account_name
       FROM bank_statement_imports bsi
       INNER JOIN accounts a
         ON bsi.account_id = a.id
       WHERE bsi.user_id = ?
       ORDER BY bsi.created_at DESC`,
      [userId],
    );

    return res.status(200).json({
      success: true,
      imports,
    });
  } catch (error) {
    console.error("GET BANK STATEMENT IMPORTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve import history.",
    });
  }
};

module.exports = {
  uploadBankStatement,
  getBankStatementReview,
  updateBankStatementRow,
  confirmBankStatementImport,
  getBankStatementImports,
};
