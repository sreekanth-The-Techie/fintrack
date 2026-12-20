const express = require("express");
const { protect } = require("../middleware/authMiddleware");

const {
  getRecurringTransactions,
  createRecurringTransaction,
  updateRecurringStatus,
} = require("../controllers/recurringTransactionController");

const router = express.Router();

router.use(protect);

router.get("/", getRecurringTransactions);
router.post("/", createRecurringTransaction);
router.patch("/:id/status", updateRecurringStatus);

module.exports = router;
