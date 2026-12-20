// Load environment variables before importing other modules.
require("dotenv").config();

// Import Express to create the backend application.
const express = require("express");

// Import CORS to allow frontend requests.
const cors = require("cors");

// Import Helmet to add security headers.
const helmet = require("helmet");

// Import rate limiting to protect authentication endpoints.
const rateLimit = require("express-rate-limit");

// Import the MySQL connection test function.
const { testConnection } = require("./config/db");

// Import authentication middleware.
const { protect } = require("./middleware/authMiddleware");

// Import all API route files.
const authRoutes = require("./routes/authRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const budgetRoutes = require("./routes/budgetRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const accountRoutes = require("./routes/accountRoutes");
const transferRoutes = require("./routes/transferRoutes");
const recurringTransactionRoutes = require("./routes/recurringTransactionRoutes");
const reconciliationRoutes = require("./routes/reconciliationRoutes");
const bankStatementRoutes = require("./routes/bankStatementRoutes");
const transactionExportRoutes = require("./routes/transactionExportRoutes");
// Import the recurring transaction scheduler.
const cron = require("node-cron");

// Import the function that processes due recurring transactions.
const {
  processDueRecurringTransactions,
} = require("./services/recurringTransactionService");

// Create the Express application.
const app = express();

app.use(express.json());

// Add security headers to HTTP responses.
app.use(helmet());

// Configure frontend access.
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  }),
);

// Parse incoming JSON request bodies.
app.use(express.json({ limit: "1mb" }));

// Configure authentication rate limiting.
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

// Backend health-check endpoint.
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

// Register authentication routes.
app.use("/api/auth", authLimiter, authRoutes);

// Register transaction routes.
app.use("/api/transactions", transactionRoutes);

// Register category routes.
app.use("/api/categories", categoryRoutes);

// Register budget routes.
app.use("/api/budgets", budgetRoutes);

// Register analytics routes.
app.use("/api/analytics", analyticsRoutes);

// Register account routes.
app.use("/api/accounts", accountRoutes);

// Register account transfer routes.
app.use("/api/transfers", transferRoutes);
// Register Bank Statement  routes.

app.use("/api/bank-statements", bankStatementRoutes);

// Register recurring transaction routes.
app.use("/api/recurring-transactions", recurringTransactionRoutes);
app.use("/api/reconciliations", reconciliationRoutes);

app.use("/api/transactions/export", transactionExportRoutes);

// Handle requests to unknown API endpoints.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// Start the backend server.
const startServer = async () => {
  try {
    // Verify the MySQL database connection.
    await testConnection();

    // Get the configured port or use port 5000.
    const PORT = process.env.PORT || 5000;

    // Start listening for incoming requests.
    app.listen(PORT, () => {
      console.log(`FinTrack server running on port ${PORT}`);
    });

    // Process recurring transactions that are already due.
    processDueRecurringTransactions().catch((error) => {
      console.error("Initial recurring transaction processing failed:", error);
    });

    // Schedule recurring transaction processing every day at 12:05 AM UTC.
    cron.schedule(
      "5 0 * * *",
      async () => {
        try {
          await processDueRecurringTransactions();
          console.log("Recurring transactions processed successfully.");
        } catch (error) {
          console.error("Recurring transaction scheduler failed:", error);
        }
      },
      {
        timezone: "UTC",
      },
    );

    console.log("Recurring transaction scheduler initialized.");
  } catch (error) {
    // Display the startup error if the database connection fails.
    console.error("Failed to start server:", error.message);

    // Stop the application when startup fails.
    process.exit(1);
  }
};

// Execute the server startup function.
startServer();

// Export the Express application.
module.exports = app;
