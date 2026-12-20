const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/bankStatementUpload");

const {
  uploadBankStatement,
  getBankStatementReview,
  updateBankStatementRow,
  confirmBankStatementImport,
  getBankStatementImports,
} = require("../controllers/bankStatementController");

// Upload CSV file
router.post("/upload", protect, upload.single("file"), uploadBankStatement);

// Get all uploaded bank statements
router.get("/", protect, getBankStatementImports);

// Get transactions for a particular import
router.get("/:importId/review", protect, getBankStatementReview);

// Assign category or ignore a transaction
router.patch("/:importId/rows/:rowId", protect, updateBankStatementRow);

// Confirm and import transactions
router.post("/:importId/confirm", protect, confirmBankStatementImport);

module.exports = router;
