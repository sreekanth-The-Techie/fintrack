const express = require("express");

const {
  register,
  login,
  updateProfile,
  changePassword,
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Public authentication routes.
router.post("/register", register);
router.post("/login", login);

// Protected account routes.
router.patch("/profile", protect, updateProfile);
router.patch("/change-password", protect, changePassword);

module.exports = router;
