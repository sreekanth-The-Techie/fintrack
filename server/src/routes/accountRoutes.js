const express = require("express");

const { protect } = require("../middleware/authMiddleware");

const {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  getAccountBalance,
} = require("../controllers/accountController");

const router = express.Router();

// All account routes require authentication.
router.use(protect);

// Get all accounts.
router.get("/", getAccounts);

// Create an account.
router.post("/", createAccount);

// Get a specific account balance.
router.get("/:id/balance", getAccountBalance);

// Update an account.
router.put("/:id", updateAccount);

// Delete an account.
router.delete("/:id", deleteAccount);

module.exports = router;
