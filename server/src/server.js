// Load environment variables first, before any module that reads process.env.
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const { testConnection } = require("./config/db");
const { protect } = require("./middleware/authMiddleware");

const authRoutes = require("./routes/authRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const budgetRoutes = require("./routes/budgetRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");

const app = express();

// Add security-related HTTP headers.
app.use(helmet());

// Allow requests from the React frontend.
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  }),
);

// Limit incoming JSON payload size.
app.use(express.json({ limit: "1mb" }));

// Limit repeated login and registration attempts.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again later.",
  },
});

// Check backend health.
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "FinTrack API is running!",
  });
});

// Example protected endpoint (defined before the auth router, so it is not rate limited).
app.get("/api/auth/profile", protect, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authenticated user profile.",
    user: req.user,
  });
});

// Register API routes.
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/analytics", analyticsRoutes);

// Handle unknown API routes.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// Start the server after checking MySQL.
const startServer = async () => {
  try {
    await testConnection();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`FinTrack server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
