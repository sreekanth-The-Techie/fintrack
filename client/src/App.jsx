import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { Box, Typography } from "@mui/material";
import { useSelector } from "react-redux";

import AppLayout from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Analytics from "./pages/Analytics";
import Categories from "./pages/Categories";

import { checkBackendHealth } from "./services/healthService";

import Transactions from "./pages/Transactions";
import Budgets from "./pages/Budgets";

import Accounts from "./pages/Accounts";
import Settings from "./pages/Settings";
import Transfers from "./pages/Transfers";
import RecurringTransactions from "./pages/RecurringTransactions";
import Reconciliation from "./pages/Reconciliation";

import BankStatementImport from "./pages/BankStatementImport";
// Temporary placeholder pages.
function PlaceholderPage({ title }) {
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5">{title}</Typography>
      <Typography color="text.secondary">
        This module will be implemented in our application.
      </Typography>
    </Box>
  );
}

// Protect pages that require login.
function ProtectedLayout() {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/accounts" element={<Accounts />} />
        <Route path="/transfers" element={<Transfers />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route
          path="/recurring-transactions"
          element={<RecurringTransactions />}
        />
        <Route
          path="/bank-statement-import"
          element={<BankStatementImport />}
        />
        <Route path="/reconciliation" element={<Reconciliation />} />

        <Route path="/budgets" element={<Budgets />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </AppLayout>
  );
}

function App() {
  useEffect(() => {
    checkBackendHealth()
      .then((result) => console.log("Backend connection:", result.message))
      .catch((error) =>
        console.error("Backend connection failed:", error.message),
      );
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/*" element={<ProtectedLayout />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
