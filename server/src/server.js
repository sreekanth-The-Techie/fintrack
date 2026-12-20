// Load environment variables before importing other modules.
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cron = require("node-cron");

const { testConnection } = require("./config/db");
const { protect } = require("./middleware/authMiddleware");

// Import API routes.
const authRoutes = require("./routes/authRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const budgetRoutes = require("./routes/budgetRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const accountRoutes = require("./routes/accountRoutes");
const transferRoutes = require("./routes/transferRoutes");
const recurringTransactionRoutes = require("./routes/recurringTransactionRoutes");

// Import recurring transaction processor.
const {
  processDueRecurringTransactions,
} = require("./services/recurringTransactionService");

const app = express();

// Security headers.
app.use(helmet());

// Frontend CORS configuration.
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  }),
);

// JSON request body parsing.
app.use(express.json({ limit: "1mb" }));

// Authentication rate limiter.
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

// Health check.
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "FinTrack API is running!",
  });
});

// Protected user profile endpoint.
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
app.use("/api/accounts", accountRoutes);
app.use("/api/transfers", transferRoutes);
app.use("/api/recurring-transactions", recurringTransactionRoutes);

// Handle unknown routes.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// Start the application after checking the database.
const startServer = async () => {
  try {
    await testConnection();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`FinTrack server running on port ${PORT}`);
    });

    // Process overdue recurring transactions at startup.
    processDueRecurringTransactions();

    // Run the recurring transaction processor daily at 00:05 UTC.
    // The service currently calculates today's date using UTC.
    cron.schedule(
      "5 0 * * *",
      async () => {
        await processDueRecurringTransactions();
      },
      {
        timezone: "UTC",
      },
    );

    console.log("Recurring transaction scheduler initialized.");
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
