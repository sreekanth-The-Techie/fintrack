const { pool } = require("../config/db");
const { parse } = require("csv-parse/sync");

// Validate YYYY-MM-DD date format.
const isValidDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

// Upload and process bank statement.
const uploadBankStatement = async (req, res) => {
  let connection;

  try {
    // Get authenticated user and account ID.
    const userId = Number(req.user?.id);
    const accountId = Number(req.body?.account_id);

    // Temporary debugging.
    console.log("JWT USER:", req.user);
    console.log("AUTHENTICATED USER ID:", userId);
    console.log("ACCOUNT ID:", accountId);

    // Validate authentication.
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid authenticated user.",
      });
    }

    // Validate account ID.
    if (!Number.isSafeInteger(accountId) || accountId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid account.",
      });
    }

    // Validate uploaded CSV.
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a CSV file.",
      });
    }

    // Verify account ownership.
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

    // Check empty CSV.
    if (!records.length) {
      return res.status(400).json({
        success: false,
        message: "CSV contains no transactions.",
      });
    }

    // Validate CSV columns.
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

    // Validate transaction records.
    const preparedRows = [];
    const errors = [];

    records.forEach((record, index) => {
      const rowNumber = index + 2;

      const date = String(record.date || "").trim();
      const description = String(record.description || "").trim();
      const amountText = String(record.amount || "").replace(/,/g, "");
      const amount = Number(amountText);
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

      preparedRows.push({
        date,
        description,
        amount,
        type,
      });
    });

    if (errors.length) {
      return res.status(400).json({
        success: false,
        message: "Please correct the CSV data.",
        errors: errors.slice(0, 30),
        totalErrors: errors.length,
      });
    }

    // Calculate statement date range.
    const dates = preparedRows.map((row) => row.date).sort();

    // Start database transaction.
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Create import history.
    const [importResult] = await connection.execute(
      `INSERT INTO bank_statement_imports
      (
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

    // Detect duplicates.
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

      // Check duplicate inside uploaded CSV.
      if (seenRows.has(duplicateKey)) {
        matchStatus = "duplicate";
        duplicateCount++;
      } else {
        seenRows.add(duplicateKey);

        // Check existing transactions.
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

        if (existingTransactions.length) {
          matchStatus = "duplicate";
          matchedTransactionId = existingTransactions[0].id;
          duplicateCount++;
        }
      }

      if (matchStatus === "pending") {
        pendingCount++;
      }

      // Save staging row for review.
      await connection.execute(
        `INSERT INTO bank_statement_rows
        (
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

    // Update import status.
    await connection.execute(
      `UPDATE bank_statement_imports
       SET status = 'review',
           duplicate_rows = ?
       WHERE id = ? AND user_id = ?`,
      [duplicateCount, importId, userId],
    );

    // Commit changes.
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
    // Roll back failed database transaction.
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }
    }

    console.error("BANK STATEMENT UPLOAD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process the bank statement.",
      error: error.message,
      code: error.code || null,
      sqlMessage: error.sqlMessage || null,
    });
  } finally {
    // Release database connection.
    if (connection) {
      connection.release();
    }
  }
};

// Get uploaded bank statement rows for review.
const getBankStatementReview = async (req, res) => {
  try {
    // Get authenticated user ID.
    const userId = Number(req.user.id);

    // Get import ID from URL.
    const importId = Number(req.params.importId);

    // Validate import ID.
    if (!Number.isSafeInteger(importId) || importId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid import ID.",
      });
    }

    // Check whether this import belongs to the logged-in user.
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

    // Stop if the import does not exist or belongs to another user.
    if (imports.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Bank statement import not found.",
      });
    }

    // Retrieve staged transactions.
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

    // Retrieve categories available for income and expenses.
    const [categories] = await pool.execute(
      `SELECT id, name, type
       FROM categories
       ORDER BY type ASC, name ASC`,
    );

    // Return import details, rows and categories.
    return res.status(200).json({
      success: true,
      import: imports[0],
      rows,
      categories,
    });
  } catch (error) {
    // Log the actual error on the server.
    console.error("BANK STATEMENT REVIEW ERROR:", error);

    // Return a safe error response.
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve bank statement review.",
    });
  }
};

// Assign a category or ignore a staged bank statement row.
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

    // Validate the requested action.
    if (!["assign_category", "ignore"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be assign_category or ignore.",
      });
    }

    // Validate the category ID before touching the database.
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

    // Start a database transaction.
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock the row and confirm that it belongs to this user's import.
    const [rows] = await connection.execute(
      `SELECT
        r.id,
        r.type,
        r.match_status,
        i.status AS import_status
       FROM bank_statement_rows r
       INNER JOIN bank_statement_imports i ON r.import_id = i.id
       WHERE r.id = ? AND r.import_id = ? AND i.user_id = ?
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

    // Only imports that are still under review can be changed.
    if (row.import_status !== "review") {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "This import is no longer open for review.",
      });
    }

    if (action === "ignore") {
      // Mark the row as ignored and clear any selected category.
      await connection.execute(
        `UPDATE bank_statement_rows
         SET match_status = 'ignored',
             category_id = NULL
         WHERE id = ? AND import_id = ?`,
        [rowId, importId],
      );
    } else {
      // Duplicate rows should be ignored instead of categorized.
      if (row.match_status === "duplicate") {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Duplicate rows cannot be categorized. Ignore them instead.",
        });
      }

      // The category must exist and match the row's income/expense type.
      const [categories] = await connection.execute(
        "SELECT id FROM categories WHERE id = ? AND type = ?",
        [numericCategoryId, row.type],
      );

      if (categories.length === 0) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Invalid category for this transaction type.",
        });
      }

      // Save the category and keep the row pending until it is imported.
      await connection.execute(
        `UPDATE bank_statement_rows
         SET category_id = ?,
             match_status = 'pending'
         WHERE id = ? AND import_id = ?`,
        [numericCategoryId, rowId, importId],
      );
    }

    // Commit all database changes.
    await connection.commit();

    return res.status(200).json({
      success: true,
      message:
        action === "ignore"
          ? "Row ignored successfully."
          : "Category assigned successfully.",
    });
  } catch (error) {
    // Roll back failed database transaction.
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }
    }

    console.error("BANK STATEMENT ROW UPDATE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update the bank statement row.",
    });
  } finally {
    // Release the database connection.
    if (connection) {
      connection.release();
    }
  }
};

// Confirm and import reviewed bank statement transactions.
const confirmBankStatementImport = async (req, res) => {
  let connection;

  try {
    const userId = Number(req.user.id);
    const importId = Number(req.params.importId);

    if (
      !Number.isSafeInteger(importId) ||
      importId <= 0 ||
      !Number.isSafeInteger(userId) ||
      userId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid user or import ID.",
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock and verify the import.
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

    // Prevent confirming an import more than once.
    if (statementImport.status !== "review") {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: `This import cannot be confirmed. Current status: ${statementImport.status}.`,
      });
    }

    // Lock all pending rows for this import.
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

    // Every pending row must have a category.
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
      // Verify the category still exists and matches the transaction type.
      const [categories] = await connection.execute(
        `SELECT id
         FROM categories
         WHERE id = ? AND type = ?`,
        [row.category_id, row.type],
      );

      if (categories.length === 0) {
        throw new Error(`Invalid category for statement row ${row.id}.`);
      }

      // Check again for an existing matching transaction.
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
        // Mark as duplicate instead of inserting it.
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

      // Insert the approved transaction.
      const [transactionResult] = await connection.execute(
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

      // Mark the staging row as imported.
      await connection.execute(
        `UPDATE bank_statement_rows
         SET match_status = 'imported',
             imported_transaction_id = ?
         WHERE id = ? AND import_id = ?`,
        [transactionResult.insertId, row.id, importId],
      );

      importedCount++;
    }

    // Recalculate final import counts.
    const [counts] = await connection.execute(
      `SELECT
        SUM(match_status = 'imported') AS imported_rows,
        SUM(match_status = 'duplicate') AS duplicate_rows,
        SUM(match_status = 'error') AS failed_rows,
        SUM(match_status = 'ignored') AS ignored_rows
       FROM bank_statement_rows
       WHERE import_id = ?`,
      [importId],
    );

    const finalCounts = counts[0];

    // Mark the import as completed.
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
      duplicateRows: duplicateCount,
      ignoredRows: Number(finalCounts.ignored_rows || 0),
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
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// Get the logged-in user's bank statement import history.
const getBankStatementImports = async (req, res) => {
  try {
    const userId = req.user.id;

    const [imports] = await pool.query(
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
    console.error("Get bank statement imports error:", error);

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
