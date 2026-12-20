const express = require("express");

// Import authentication middleware.
const { protect } = require("../middleware/authMiddleware");

// Import recurring transaction controller functions.
const {
  getRecurringTransactions,
  createRecurringTransaction,
  updateRecurringStatus,
} = require("../controllers/recurringTransactionController");

// Create Express router.
const router = express.Router();

// Require authentication for all recurring transaction endpoints.
router.use(protect);

// Get all recurring schedules for the logged-in user.
router.get("/", getRecurringTransactions);

// Create a recurring transaction schedule.
router.post("/", createRecurringTransaction);

// Pause, resume or cancel a recurring schedule.
router.patch("/:id/status", updateRecurringStatus);

// Export the router.
module.exports = router;
