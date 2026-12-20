const express = require("express");

const { protect } = require("../middleware/authMiddleware");

const {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} = require("../controllers/transactionController");

const router = express.Router();

// All transaction routes require authentication.
router.use(protect);

// Get all transactions.
router.get("/", getTransactions);

// Create a transaction.
router.post("/", createTransaction);

// Update a transaction.
router.put("/:id", updateTransaction);

// Delete a transaction.
router.delete("/:id", deleteTransaction);

module.exports = router;
