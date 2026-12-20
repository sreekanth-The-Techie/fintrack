const express = require("express");
const { protect } = require("../middleware/authMiddleware");

const {
  getTransfers,
  createTransfer,
  getTransferById,
} = require("../controllers/transferController");

const router = express.Router();

// All transfer routes require authentication.
router.use(protect);

// Get all transfers.
router.get("/", getTransfers);

// Create a transfer.
router.post("/", createTransfer);

// Get one transfer.
router.get("/:id", getTransferById);

module.exports = router;
