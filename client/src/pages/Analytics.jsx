import { useCallback, useEffect, useState } from "react";

import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  useTheme,
} from "@mui/material";

import {
  AccountBalanceWalletRounded,
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  SavingsRounded,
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
  LineChart,
  Line,
} from "recharts";

import { getAnalytics } from "../services/analyticsService";

// Get the current month in local time.
const getCurrentMonth = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
};

// Format amounts as Indian Rupees.
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
};

// Format large chart values in compact form.
const formatCompactCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(amount) || 0);
};

// Convert YYYY-MM into a readable month.
const formatMonth = (month) => {
  if (!month) return "-";

  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(year, monthNumber - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
};

// Display a summary card.
function SummaryCard({
  title,
  amount,
  displayValue,
  icon,
  color,
  description,
}) {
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
          {displayValue ?? formatCurrency(amount)}
        </Typography>

        <Typography variant="caption" color="text.secondary">
          {description}
        </Typography>
      </CardContent>
    </Card>
  );
}

// Display an empty chart message.
function EmptyChart({ message }) {
  return (
    <Box
      sx={{
        height: 300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        px: 2,
      }}
    >
      <Typography color="text.secondary">{message}</Typography>
    </Box>
  );
}

function Analytics() {
  const theme = useTheme();

  // Selected month.
  const [month, setMonth] = useState(getCurrentMonth());

  // Number of months to show in the trend chart.
  const [months, setMonths] = useState(6);

  // Analytics API data.
  const [analytics, setAnalytics] = useState(null);

  // Loading and error states.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load analytics from the backend.
  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getAnalytics(month, months);

      setAnalytics(result);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load analytics. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [month, months]);

  // Fetch data whenever month or trend period changes.
  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // Read summary values.
  const summary = analytics?.summary || {
    totalIncome: 0,
    totalExpenses: 0,
    netSavings: 0,
    transactionCount: 0,
  };

  // Read chart data.
  const categoryBreakdown = analytics?.categoryBreakdown || [];
  const monthlyTrend = analytics?.monthlyTrend || [];

  // Prepare readable month labels for the trend chart.
  const formattedTrend = monthlyTrend.map((item) => ({
    ...item,
    monthLabel: formatMonth(item.month),
  }));

  // Prepare category chart colors.
  const chartColors = [
    theme.palette.primary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
    theme.palette.info.main,
    "#8E6BC8",
    "#D17A43",
    "#4C9A8A",
    "#A66D8F",
    "#7C8798",
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page heading and filters. */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", md: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Analytics
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Understand your income, expenses and savings.
          </Typography>
        </Box>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            label="Select Month"
            type="month"
            size="small"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            slotProps={{
              inputLabel: { shrink: true },
            }}
          />

          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Trend Period</InputLabel>

            <Select
              value={months}
              label="Trend Period"
              onChange={(event) => setMonths(Number(event.target.value))}
            >
              <MenuItem value={3}>Last 3 monthsss</MenuItem>
              <MenuItem value={6}>Last 6 months</MenuItem>
              <MenuItem value={12}>Last 12 months</MenuItem>
            </Select>
          </FormControl>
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
          {/* Monthly summary cards. */}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <SummaryCard
                title="Total Income"
                amount={summary.totalIncome}
                icon={<ArrowDownwardRounded />}
                color={theme.palette.success.main}
                description="Money received this month"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <SummaryCard
                title="Total Expenses"
                amount={summary.totalExpenses}
                icon={<ArrowUpwardRounded />}
                color={theme.palette.error.main}
                description="Money spent this month"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <SummaryCard
                title="Net Savings"
                amount={summary.netSavings}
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
                amount={summary.transactionCount}
                displayValue={Number(summary.transactionCount).toLocaleString(
                  "en-IN",
                )}
                icon={<AccountBalanceWalletRounded />}
                color={theme.palette.primary.main}
                description="Total transactions this month"
              />
            </Grid>
          </Grid>

          {/* Income versus expense chart. */}
          <Card sx={{ borderRadius: 3, mb: 3 }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700}>
                Income vs Expenses
              </Typography>

              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Monthly comparison for the selected trend period.
              </Typography>

              {formattedTrend.every(
                (item) => item.income === 0 && item.expenses === 0,
              ) ? (
                <EmptyChart message="No income or expense data available for this period." />
              ) : (
                <Box sx={{ width: "100%", height: 330 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={formattedTrend}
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

          {/* Category breakdown and savings trend. */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Card sx={{ height: "100%", borderRadius: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700}>
                    Expense Breakdown
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    Where your money was spent in {formatMonth(month)}.
                  </Typography>

                  {categoryBreakdown.length === 0 ? (
                    <EmptyChart message="No expense categories available for this month." />
                  ) : (
                    <Box sx={{ width: "100%", height: 330 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryBreakdown}
                            dataKey="totalAmount"
                            nameKey="categoryName"
                            cx="50%"
                            cy="50%"
                            outerRadius={105}
                            innerRadius={55}
                            paddingAngle={2}
                            label={({ percent }) =>
                              `${(percent * 100).toFixed(0)}%`
                            }
                          >
                            {categoryBreakdown.map((item, index) => (
                              <Cell
                                key={item.categoryName}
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
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, lg: 6 }}>
              <Card sx={{ height: "100%", borderRadius: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={700}>
                    Savings Trend
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    Monthly savings calculated from income minus expenses.
                  </Typography>

                  {formattedTrend.every(
                    (item) => item.income === 0 && item.expenses === 0,
                  ) ? (
                    <EmptyChart message="No savings trend data available for this period." />
                  ) : (
                    <Box sx={{ width: "100%", height: 330 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={formattedTrend}
                          margin={{
                            top: 10,
                            right: 10,
                            left: 10,
                            bottom: 5,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />

                          <XAxis dataKey="monthLabel" tick={{ fontSize: 12 }} />

                          <YAxis
                            tickFormatter={formatCompactCurrency}
                            tick={{ fontSize: 12 }}
                          />

                          <Tooltip
                            formatter={(value) => formatCurrency(value)}
                          />

                          <Legend />

                          <Line
                            type="monotone"
                            dataKey="savings"
                            name="Savings"
                            stroke={theme.palette.primary.main}
                            strokeWidth={3}
                            dot={{ r: 4 }}
                            activeDot={{ r: 7 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Category details table. */}
          <Card sx={{ borderRadius: 3, mt: 3 }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700}>
                Expense Category Details
              </Typography>

              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Total amount spent in each category.
              </Typography>

              {categoryBreakdown.length === 0 ? (
                <Typography color="text.secondary" sx={{ py: 2 }}>
                  No expense records for this month.
                </Typography>
              ) : (
                <Stack spacing={2}>
                  {categoryBreakdown.map((category, index) => {
                    const percentage =
                      summary.totalExpenses > 0
                        ? (Number(category.totalAmount) /
                            summary.totalExpenses) *
                          100
                        : 0;

                    return (
                      <Box key={category.categoryName}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          spacing={2}
                          sx={{ mb: 1 }}
                        >
                          <Typography fontWeight={600}>
                            {category.categoryName}
                          </Typography>

                          <Typography fontWeight={600}>
                            {formatCurrency(category.totalAmount)}
                          </Typography>
                        </Stack>

                        <Box
                          sx={{
                            height: 9,
                            bgcolor: "action.hover",
                            borderRadius: 5,
                            overflow: "hidden",
                          }}
                        >
                          <Box
                            sx={{
                              height: "100%",
                              width: `${Math.min(percentage, 100)}%`,
                              bgcolor: chartColors[index % chartColors.length],
                              borderRadius: 5,
                            }}
                          />
                        </Box>

                        <Typography variant="caption" color="text.secondary">
                          {percentage.toFixed(1)}% of total expenses
                        </Typography>
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}

export default Analytics;
