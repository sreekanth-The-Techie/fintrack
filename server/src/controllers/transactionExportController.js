const { pool } = require("../config/db");
const PDFDocument = require("pdfkit");

const getExportTransactions = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, type } = req.query;

    let query = `
      SELECT
        t.id,
        t.title,
        t.amount,
        t.type,
        t.transaction_date,
        t.description,
        c.name AS category_name,
        a.account_name
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN accounts a ON t.account_id = a.id
      WHERE t.user_id = ?
    `;

    const params = [userId];

    if (startDate) {
      query += " AND t.transaction_date >= ?";
      params.push(startDate);
    }

    if (endDate) {
      query += " AND t.transaction_date <= ?";
      params.push(endDate);
    }

    if (type && ["income", "expense"].includes(type)) {
      query += " AND t.type = ?";
      params.push(type);
    }

    query += " ORDER BY t.transaction_date DESC, t.id DESC";

    const [rows] = await pool.query(query, params);

    return rows;
  } catch (error) {
    throw error;
  }
};

const exportTransactionsCSV = async (req, res) => {
  try {
    console.log("CSV Export User ID:", req.user.id);

    const rows = await getExportTransactions(req, res);

    console.log("CSV Export Transaction Count:", rows.length);

    const headers = [
      "ID",
      "Title",
      "Amount",
      "Type",
      "Category",
      "Account",
      "Date",
      "Description",
    ];

    const escapeCSV = (value) => {
      const text = String(value ?? "");
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) =>
        [
          row.id,
          row.title,
          row.amount,
          row.type,
          row.category_name,
          row.account_name,
          row.transaction_date
            ? new Date(row.transaction_date).toISOString().slice(0, 10)
            : "",
          row.description,
        ]
          .map(escapeCSV)
          .join(","),
      ),
    ].join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");

    res.setHeader(
      "Content-Disposition",
      'attachment; filename="fintrack-transactions.csv"',
    );

    return res.send("\uFEFF" + csv);
  } catch (error) {
    console.error("CSV export error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to export transactions.",
    });
  }
};

const exportTransactionsPDF = async (req, res) => {
  try {
    // TEMPORARY DEBUGGING: remove this log before production.
    console.log("PDF Export User ID:", req.user.id);

    const rows = await getExportTransactions(req, res);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="fintrack-transactions.pdf"',
    );

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    doc.pipe(res);

    doc.fontSize(20).text("FinTrack - Transaction Report");
    doc.moveDown();

    doc.fontSize(10).text(`Generated: ${new Date().toLocaleDateString()}`);
    doc.text(`Total transactions: ${rows.length}`);
    doc.moveDown();

    if (rows.length === 0) {
      doc.text("No transactions found for the selected filters.");
    }

    rows.forEach((row, index) => {
      const date = row.transaction_date
        ? new Date(row.transaction_date).toISOString().slice(0, 10)
        : "";

      doc.fontSize(11).text(`${index + 1}. ${row.title || "Untitled"}`);

      doc
        .fontSize(9)
        .text(`Date: ${date} | Type: ${row.type} | Amount: ${row.amount}`);

      doc.text(
        `Category: ${row.category_name || "-"} | Account: ${row.account_name || "-"}`,
      );

      if (row.description) {
        doc.text(`Description: ${row.description}`);
      }

      doc.moveDown(0.7);
    });

    doc.end();
  } catch (error) {
    console.error("PDF export error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Unable to export transactions.",
      });
    }

    res.destroy(error);
  }
};

module.exports = {
  exportTransactionsCSV,
  exportTransactionsPDF,
};
