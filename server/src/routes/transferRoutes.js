const express = require("express");

const { protect } = require("../middleware/authMiddleware");

const {
  getTransfers,
  createTransfer,
  getTransferById,
} = require("../controllers/transferController");

const router = express.Router();

// Protect all transfer endpoints.
router.use(protect);

// Get all transfers for the logged-in user.
router.get("/", getTransfers);

// Create a new account transfer.
router.post("/", createTransfer);

// Get one transfer by ID.
router.get("/:id", getTransferById);

module.exports = router;
