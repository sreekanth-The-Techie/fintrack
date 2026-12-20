import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";

import {
  AccountBalanceWalletRounded,
  AddRounded,
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  ReceiptLongRounded,
  SavingsRounded,
  TrendingUpRounded,
} from "@mui/icons-material";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import { getAnalytics } from "../services/analyticsService";
import { getTransactions } from "../services/transactionService";
import { getAccounts } from "../services/accountService";
import { getTransfers } from "../services/transferService";

// Get the current month in YYYY-MM format.
const getCurrentMonth = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
};

// Format currency in Indian Rupees.
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
};

// Format compact chart values.
const formatCompactCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(amount) || 0);
};

// Format a transaction date without timezone shifting.
const formatDate = (date) => {
  if (!date) return "-";

  const dateValue = String(date).slice(0, 10);
  const [year, month, day] = dateValue.split("-");

  if (!year || !month || !day) return dateValue;

  return `${day}-${month}-${year}`;
};

// Format YYYY-MM into a readable month.
const formatMonth = (month) => {
  if (!month) return "-";

  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(year, monthNumber - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
};

// Dashboard summary card.
function SummaryCard({ title, amount, icon, color, description }) {
  return (
    <Card sx={{ height: "100%", borderRadius: 3 }}>
      <CardContent>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Typography variant="body2" color="text.secondary">
            {title}
          </Typography>

          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color,
              bgcolor: `${color}18`,
            }}
          >
            {icon}
          </Box>
        </Stack>

        <Typography variant="h5" fontWeight={700} sx={{ mt: 2, mb: 0.5 }}>
          {amount}
        </Typography>

        <Typography variant="caption" color="text.secondary">
          {description}
        </Typography>
      </CardContent>
    </Card>
  );
}

function Dashboard() {
  const theme = useTheme();
  const navigate = useNavigate();

  const [analytics, setAnalytics] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [transfers, setTransfers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentMonth = getCurrentMonth();

  // Load dashboard information from the backend.
  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [
        analyticsResult,
        transactionResult,
        accountResult,
        transferResult,
      ] = await Promise.all([
        getAnalytics(currentMonth, 6),
        getTransactions(),
        getAccounts(),
        getTransfers(),
      ]);

      setAnalytics(analyticsResult);
      setTransactions(transactionResult.transactions || []);
      setAccounts(accountResult.accounts || []);
      setTransfers(transferResult.transfers || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load dashboard information.",
      );
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  // Load dashboard data when the page opens.
  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = analytics?.summary || {
    totalIncome: 0,
    totalExpenses: 0,
    netSavings: 0,
    transactionCount: 0,
  };

  const categoryBreakdown = analytics?.categoryBreakdown || [];

  const monthlyTrend = (analytics?.monthlyTrend || []).map((item) => ({
    ...item,
    monthLabel: formatMonth(item.month),
  }));

  // Sort transactions by date and show the five latest.
  const recentTransactions = [...transactions]
    .sort((a, b) =>
      String(b.transaction_date).localeCompare(String(a.transaction_date)),
    )
    .slice(0, 5);

  // Calculate the combined balance across all accounts.
  const totalAccountBalance = accounts.reduce(
    (total, account) => total + (Number(account.current_balance) || 0),
    0,
  );

  // Sort transfers by date and show the five latest.
  const recentTransfers = [...transfers]
    .sort((a, b) =>
      String(b.transfer_date).localeCompare(String(a.transfer_date)),
    )
    .slice(0, 5);

  // Chart colors.
  const chartColors = [
    theme.palette.primary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
    theme.palette.info.main,
    "#8E6BC8",
    "#D17A43",
    "#4C9A8A",
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Dashboard heading. */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Dashboard
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Here's an overview of your finances for {formatMonth(currentMonth)}.
          </Typography>
        </Box>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button
            variant="outlined"
            startIcon={<AccountBalanceWalletRounded />}
            onClick={() => navigate("/accounts")}
          >
            Accounts
          </Button>
          <Button
            variant="outlined"
            startIcon={<TrendingUpRounded />}
            onClick={() => navigate("/transfers")}
          >
            Transfer Money
          </Button>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => navigate("/transactions")}
          >
            Add Transaction
          </Button>
        </Stack>
      </Stack>

      {/* Error message. */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Loading state. */}
      {loading ? (
        <Box
          sx={{
            minHeight: 350,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CircularProgress />
        </Box>
      ) : (
        <>
          {/* Financial summary cards. */}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6, lg: 4, xl: 3 }}>
              <SummaryCard
                title="Total Account Balance"
                amount={formatCurrency(totalAccountBalance)}
                icon={<AccountBalanceWalletRounded />}
                color={theme.palette.primary.main}
                description="Current balance across all accounts"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <SummaryCard
                title="Total Income"
                amount={formatCurrency(summary.totalIncome)}
                icon={<ArrowDownwardRounded />}
                color={theme.palette.success.main}
                description="Income received this month"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <SummaryCard
                title="Total Expenses"
                amount={formatCurrency(summary.totalExpenses)}
                icon={<ArrowUpwardRounded />}
                color={theme.palette.error.main}
                description="Expenses recorded this month"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <SummaryCard
                title="Net Savings"
                amount={formatCurrency(summary.netSavings)}
                icon={<SavingsRounded />}
                color={
                  summary.netSavings >= 0
                    ? theme.palette.success.main
                    : theme.palette.error.main
                }
                description="Income minus expenses"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <SummaryCard
                title="Transactions"
                amount={Number(summary.transactionCount).toLocaleString(
                  "en-IN",
                )}
                icon={<ReceiptLongRounded />}
                color={theme.palette.primary.main}
                description="Transactions this month"
              />
            </Grid>
          </Grid>

          {/* Income and expense trend. */}
          <Card sx={{ borderRadius: 3, mb: 3 }}>
            <CardContent>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 2 }}
              >
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Cash Flow Overview
                  </Typography>

                  <Typography variant="body2" color="text.secondary">
                    Income and expenses over the last six months.
                  </Typography>
                </Box>

                <TrendingUpRounded color="action" />
              </Stack>

              {monthlyTrend.every(
                (item) => item.income === 0 && item.expenses === 0,
              ) ? (
                <Box
                  sx={{
                    height: 300,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Typography color="text.secondary">
                    No financial activity available yet.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ width: "100%", height: 320 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={monthlyTrend}
                      margin={{
                        top: 10,
                        right: 10,
                        left: 10,
                        bottom: 5,
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />

                      <XAxis dataKey="monthLabel" tick={{ fontSize: 12 }} />

                      <YAxis
                        tickFormatter={formatCompactCurrency}
                        tick={{ fontSize: 12 }}
                      />

                      <Tooltip formatter={(value) => formatCurrency(value)} />

                      <Legend />

                      <Bar
                        dataKey="income"
                        name="Income"
                        fill={theme.palette.success.main}
                        radius={[5, 5, 0, 0]}
                      />

                      <Bar
                        dataKey="expenses"
                        name="Expenses"
                        fill={theme.palette.error.main}
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Accounts overview. */}
          <Card sx={{ borderRadius: 3, mb: 3 }}>
            <CardContent>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 2 }}
              >
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Accounts & Wallets
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Current balances across your accounts.
                  </Typography>
                </Box>
                <Button size="small" onClick={() => navigate("/accounts")}>
                  Manage Accounts
                </Button>
              </Stack>

              {accounts.length === 0 ? (
                <Box sx={{ py: 3, textAlign: "center" }}>
                  <Typography color="text.secondary">
                    No accounts available. Create an account to get started.
                  </Typography>
                  <Button sx={{ mt: 1 }} onClick={() => navigate("/accounts")}>
                    Add Account
                  </Button>
                </Box>
              ) : (
                <Grid container spacing={2}>
                  {accounts.slice(0, 4).map((account) => (
                    <Grid key={account.id} size={{ xs: 12, sm: 6, md: 3 }}>
                      <Card
                        variant="outlined"
                        sx={{ height: "100%", borderRadius: 2 }}
                      >
                        <CardContent>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                          >
                            <Typography fontWeight={600} noWrap>
                              {account.account_name}
                            </Typography>
                            <AccountBalanceWalletRounded color="action" />
                          </Stack>
                          <Typography
                            variant="h6"
                            fontWeight={700}
                            sx={{ mt: 1.5 }}
                          >
                            {formatCurrency(account.current_balance)}
                          </Typography>
                          <Chip
                            size="small"
                            label={String(
                              account.account_type || "account",
                            ).replace(/_/g, " ")}
                            sx={{ mt: 1, textTransform: "capitalize" }}
                          />
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              )}
            </CardContent>
          </Card>

          {/* Recent account transfers. */}
          <Card sx={{ borderRadius: 3, mb: 3 }}>
            <CardContent>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 2 }}
              >
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Recent Transfers
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Money moved between your accounts.
                  </Typography>
                </Box>
                <Button size="small" onClick={() => navigate("/transfers")}>
                  View All
                </Button>
              </Stack>

              {recentTransfers.length === 0 ? (
                <Box sx={{ py: 3, textAlign: "center" }}>
                  <Typography color="text.secondary">
                    No account transfers yet.
                  </Typography>
                  <Button sx={{ mt: 1 }} onClick={() => navigate("/transfers")}>
                    Transfer Money
                  </Button>
                </Box>
              ) : (
                <Stack spacing={0}>
                  {recentTransfers.map((transfer) => (
                    <Stack
                      key={transfer.id}
                      direction={{ xs: "column", sm: "row" }}
                      alignItems={{ xs: "stretch", sm: "center" }}
                      justifyContent="space-between"
                      spacing={1}
                      sx={{
                        py: 1.5,
                        borderBottom: "1px solid",
                        borderColor: "divider",
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography fontWeight={600} variant="body2">
                          {transfer.from_account_name || "Source account"}
                          {"  →  "}
                          {transfer.to_account_name || "Destination account"}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatDate(transfer.transfer_date)}
                          {transfer.description
                            ? ` • ${transfer.description}`
                            : ""}
                        </Typography>
                      </Box>
                      <Typography
                        fontWeight={700}
                        sx={{ whiteSpace: "nowrap" }}
                      >
                        {formatCurrency(transfer.amount)}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>

          {/* Recent transactions and expense categories. */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Card sx={{ height: "100%", borderRadius: 3 }}>
                <CardContent>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mb: 2 }}
                  >
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        Recent Transactions
                      </Typography>

                      <Typography variant="body2" color="text.secondary">
                        Your latest financial activity.
                      </Typography>
                    </Box>

                    <Button
                      size="small"
                      onClick={() => navigate("/transactions")}
                    >
                      View All
                    </Button>
                  </Stack>

                  {recentTransactions.length === 0 ? (
                    <Box sx={{ py: 5, textAlign: "center" }}>
                      <ReceiptLongRounded
                        sx={{
                          fontSize: 42,
                          color: "text.secondary",
                          mb: 1,
                        }}
                      />

                      <Typography fontWeight={600}>
                        No transactions yet
                      </Typography>

                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 0.5 }}
                      >
                        Add your first transaction to see it here.
                      </Typography>

                      <Button
                        sx={{ mt: 2 }}
                        variant="outlined"
                        onClick={() => navigate("/transactions")}
                      >
                        Add Transaction
                      </Button>
                    </Box>
                  ) : (
                    <Stack spacing={0}>
                      {recentTransactions.map((transaction) => {
                        const isIncome = transaction.type === "income";

                        return (
                          <Stack
                            key={transaction.id}
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            spacing={2}
                            sx={{
                              py: 1.8,
                              borderBottom: "1px solid",
                              borderColor: "divider",
                            }}
                          >
                            <Stack
                              direction="row"
                              alignItems="center"
                              spacing={1.5}
                              sx={{ minWidth: 0 }}
                            >
                              <Box
                                sx={{
                                  width: 40,
                                  height: 40,
                                  borderRadius: 2,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  bgcolor: isIncome
                                    ? "success.light"
                                    : "error.light",
                                  color: isIncome
                                    ? "success.dark"
                                    : "error.dark",
                                  flexShrink: 0,
                                }}
                              >
                                {isIncome ? (
                                  <ArrowDownwardRounded />
                                ) : (
                                  <ArrowUpwardRounded />
                                )}
                              </Box>

                              <Box sx={{ minWidth: 0 }}>
                                <Typography
                                  fontWeight={600}
                                  variant="body2"
                                  noWrap
                                >
                                  {transaction.title}
                                </Typography>

                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  display="block"
                                >
                                  {transaction.category_name || "Uncategorized"}
                                  {" • "}
                                  {formatDate(transaction.transaction_date)}
                                </Typography>
                              </Box>
                            </Stack>

                            <Typography
                              fontWeight={700}
                              color={isIncome ? "success.main" : "error.main"}
                              sx={{ whiteSpace: "nowrap" }}
                            >
                              {isIncome ? "+" : "-"}
                              {formatCurrency(transaction.amount)}
                            </Typography>
                          </Stack>
                        );
                      })}
                    </Stack>
                  )}
                </CardContent>
              </Card>
            </Grid>

            {/* Expense category breakdown. */}
            <Grid size={{ xs: 12, lg: 5 }}>
              <Card sx={{ height: "100%", borderRadius: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700}>
                    Spending by Category
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    Expense distribution for {formatMonth(currentMonth)}.
                  </Typography>

                  {categoryBreakdown.length === 0 ? (
                    <Box
                      sx={{
                        height: 280,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        textAlign: "center",
                      }}
                    >
                      <Typography color="text.secondary">
                        No expense records available this month.
                      </Typography>
                    </Box>
                  ) : (
                    <>
                      <Box sx={{ width: "100%", height: 250 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={categoryBreakdown}
                              dataKey="totalAmount"
                              nameKey="categoryName"
                              cx="50%"
                              cy="50%"
                              innerRadius={55}
                              outerRadius={90}
                              paddingAngle={2}
                            >
                              {categoryBreakdown.map((category, index) => (
                                <Cell
                                  key={category.categoryName}
                                  fill={chartColors[index % chartColors.length]}
                                />
                              ))}
                            </Pie>

                            <Tooltip
                              formatter={(value) => formatCurrency(value)}
                            />

                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      </Box>

                      <Stack spacing={1.5} sx={{ mt: 2 }}>
                        {categoryBreakdown
                          .slice(0, 5)
                          .map((category, index) => (
                            <Stack
                              key={category.categoryName}
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              spacing={2}
                            >
                              <Stack
                                direction="row"
                                alignItems="center"
                                spacing={1}
                                sx={{ minWidth: 0 }}
                              >
                                <Box
                                  sx={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: "50%",
                                    bgcolor:
                                      chartColors[index % chartColors.length],
                                    flexShrink: 0,
                                  }}
                                />

                                <Typography variant="body2" noWrap>
                                  {category.categoryName}
                                </Typography>
                              </Stack>

                              <Typography variant="body2" fontWeight={600}>
                                {formatCurrency(category.totalAmount)}
                              </Typography>
                            </Stack>
                          ))}
                      </Stack>
                    </>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
}

export default Dashboard;
