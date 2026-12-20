const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
  exportTransactionsCSV,
  exportTransactionsPDF,
} = require("../controllers/transactionExportController");

router.get("/csv", protect, exportTransactionsCSV);
router.get("/pdf", protect, exportTransactionsPDF);

module.exports = router;
