const express = require("express");
const { protect } = require("../middleware/authMiddleware");

const {
  getReconciliations,
  createReconciliation,
} = require("../controllers/reconciliationController");

const router = express.Router();

// Require authentication for all reconciliation APIs.
router.use(protect);

// Get reconciliation history.
router.get("/", getReconciliations);

// Create a new reconciliation.
router.post("/", createReconciliation);

module.exports = router;
