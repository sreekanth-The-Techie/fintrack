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

router.use(protect);

router.get("/", getAccounts);
router.post("/", createAccount);
router.get("/:id/balance", getAccountBalance);
router.put("/:id", updateAccount);
router.delete("/:id", deleteAccount);

module.exports = router;
