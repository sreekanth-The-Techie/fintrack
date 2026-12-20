import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import AutorenewRoundedIcon from "@mui/icons-material/AutorenewRounded";
import PauseCircleOutlineRoundedIcon from "@mui/icons-material/PauseCircleOutlineRounded";
import PlayCircleOutlineRoundedIcon from "@mui/icons-material/PlayCircleOutlineRounded";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";

import { getAccounts } from "../services/accountService";

import {
  getRecurringTransactions,
  createRecurringTransaction,
  updateRecurringStatus,
} from "../services/recurringTransactionService";

// Get today's date in YYYY-MM-DD format using the user's local time.
const getToday = () => new Date().toLocaleDateString("en-CA");

// Create the default form values.
const getInitialForm = () => ({
  title: "",
  amount: "",
  type: "expense",
  account_id: "",
  category_id: "",
  frequency: "monthly",
  start_date: getToday(),
  end_date: "",
  description: "",
});

// Extract arrays from API responses.
const getArray = (response, key) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.[key])) return response[key];
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

// Format Indian currency.
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
};

// Format dates safely.
const formatDate = (date) => {
  if (!date) return "-";

  const value = String(date).slice(0, 10);
  const parts = value.split("-");

  if (parts.length !== 3) return value;

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

// Get an API error message.
const getErrorMessage = (error) => {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
};

// Main recurring transactions page.
export default function RecurringTransactions() {
  // Store recurring schedules, accounts and categories.
  const [schedules, setSchedules] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);

  // Store loading and submission states.
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  // Store messages.
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Recurring transaction form.
  const [form, setForm] = useState(getInitialForm);

  // Today's date, used as the minimum start date.
  const today = getToday();

  // Load all page data.
  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [scheduleResponse, accountResponse, categoryResponse] =
        await Promise.all([
          getRecurringTransactions(),
          getAccounts(),
          import("../services/categoryService").then((module) =>
            module.getCategories(),
          ),
        ]);

      setSchedules(getArray(scheduleResponse, "recurringTransactions"));

      setAccounts(getArray(accountResponse, "accounts"));

      setCategories(getArray(categoryResponse, "categories"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Load data when the page opens.
  useEffect(() => {
    loadData();
  }, []);

  // Update form fields.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Filter categories based on transaction type.
  const filteredCategories = categories.filter(
    (category) => category.type === form.type,
  );

  // Change transaction type and reset category.
  const handleTypeChange = (event) => {
    setForm((previous) => ({
      ...previous,
      type: event.target.value,
      category_id: "",
    }));
  };

  // Create a recurring schedule.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.title.trim()) {
      setError("Please enter a transaction title.");
      return;
    }

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter a valid amount greater than zero.");
      return;
    }

    if (!form.account_id || !form.category_id) {
      setError("Please select an account and category.");
      return;
    }

    if (!form.start_date) {
      setError("Please select a start date.");
      return;
    }

    if (form.end_date && form.end_date < form.start_date) {
      setError("End date cannot be before start date.");
      return;
    }

    try {
      setSubmitting(true);

      await createRecurringTransaction({
        title: form.title.trim(),
        amount,
        type: form.type,
        account_id: Number(form.account_id),
        category_id: Number(form.category_id),
        frequency: form.frequency,
        start_date: form.start_date,
        end_date: form.end_date || null,
        description: form.description.trim(),
      });

      setSuccess("Recurring transaction created successfully.");

      // Reset the form.
      setForm(getInitialForm());

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  // Pause, resume or cancel a schedule.
  const handleStatusChange = async (id, status) => {
    try {
      setError("");
      setSuccess("");
      setUpdatingId(id);

      await updateRecurringStatus(id, status);

      setSuccess(`Recurring schedule ${status} successfully.`);

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  // Count schedules by status.
  const activeCount = schedules.filter(
    (item) => item.status === "active",
  ).length;

  const pausedCount = schedules.filter(
    (item) => item.status === "paused",
  ).length;

  const cancelledCount = schedules.filter(
    (item) => item.status === "cancelled",
  ).length;

  // Loading screen.
  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "60vh",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page heading */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          mb: 3,
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "center" },
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Recurring Transactions
          </Typography>

          <Typography sx={{ mt: 0.5, color: "text.secondary" }}>
            Manage your daily, weekly, monthly and yearly transactions.
          </Typography>
        </Box>

        <AutorenewRoundedIcon sx={{ fontSize: 42, color: "primary.main" }} />
      </Stack>

      {/* Notifications */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      {/* Summary cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Active Schedules
              </Typography>

              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {activeCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Paused Schedules
              </Typography>

              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {pausedCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Cancelled Schedules
              </Typography>

              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {cancelledCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Create recurring transaction */}
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>
            Create Recurring Transaction
          </Typography>

          <Divider sx={{ mb: 3 }} />

          <Box component="form" onSubmit={handleSubmit}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  required
                  label="Transaction Title"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Example: Monthly House Rent"
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  required
                  type="number"
                  label="Amount"
                  name="amount"
                  value={form.amount}
                  onChange={handleChange}
                  slotProps={{
                    htmlInput: {
                      min: 0.01,
                      step: 0.01,
                    },
                  }}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  label="Transaction Type"
                  name="type"
                  value={form.type}
                  onChange={handleTypeChange}
                >
                  <MenuItem value="expense">Expense</MenuItem>
                  <MenuItem value="income">Income</MenuItem>
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  required
                  label="Account"
                  name="account_id"
                  value={form.account_id}
                  onChange={handleChange}
                >
                  {accounts.map((account) => (
                    <MenuItem key={account.id} value={String(account.id)}>
                      {account.account_name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  required
                  label="Category"
                  name="category_id"
                  value={form.category_id}
                  onChange={handleChange}
                >
                  {filteredCategories.map((category) => (
                    <MenuItem key={category.id} value={String(category.id)}>
                      {category.category_name || category.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  label="Frequency"
                  name="frequency"
                  value={form.frequency}
                  onChange={handleChange}
                >
                  <MenuItem value="daily">Daily</MenuItem>
                  <MenuItem value="weekly">Weekly</MenuItem>
                  <MenuItem value="monthly">Monthly</MenuItem>
                  <MenuItem value="yearly">Yearly</MenuItem>
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  fullWidth
                  required
                  type="date"
                  label="Start Date"
                  name="start_date"
                  value={form.start_date}
                  onChange={handleChange}
                  slotProps={{
                    htmlInput: {
                      min: today,
                    },
                    inputLabel: {
                      shrink: true,
                    },
                  }}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  fullWidth
                  type="date"
                  label="End Date (Optional)"
                  name="end_date"
                  value={form.end_date}
                  onChange={handleChange}
                  slotProps={{
                    htmlInput: {
                      min: form.start_date,
                    },
                    inputLabel: {
                      shrink: true,
                    },
                  }}
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Optional description"
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  startIcon={<AutorenewRoundedIcon />}
                  disabled={submitting}
                >
                  {submitting ? "Creating..." : "Create Schedule"}
                </Button>
              </Grid>
            </Grid>
          </Box>
        </CardContent>
      </Card>

      {/* Recurring schedules table */}
      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>
            Your Recurring Schedules
          </Typography>

          <Divider sx={{ mb: 2 }} />

          {schedules.length === 0 ? (
            <Alert severity="info">
              You haven't created any recurring transactions yet.
            </Alert>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Title</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell>Frequency</TableCell>
                    <TableCell>Account</TableCell>
                    <TableCell>Next Run</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {schedules.map((schedule) => (
                    <TableRow key={schedule.id} hover>
                      <TableCell>
                        <Typography sx={{ fontWeight: 600 }}>
                          {schedule.title}
                        </Typography>

                        <Typography
                          variant="caption"
                          sx={{ color: "text.secondary" }}
                        >
                          {schedule.category_name || "-"}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Chip
                          size="small"
                          label={schedule.type}
                          color={
                            schedule.type === "income" ? "success" : "error"
                          }
                        />
                      </TableCell>

                      <TableCell>{formatCurrency(schedule.amount)}</TableCell>

                      <TableCell>{schedule.frequency}</TableCell>

                      <TableCell>{schedule.account_name || "-"}</TableCell>

                      <TableCell>
                        {formatDate(schedule.next_run_date)}
                      </TableCell>

                      <TableCell>
                        <Chip
                          size="small"
                          label={schedule.status}
                          color={
                            schedule.status === "active"
                              ? "success"
                              : schedule.status === "paused"
                                ? "warning"
                                : schedule.status === "completed"
                                  ? "info"
                                  : "default"
                          }
                        />
                      </TableCell>

                      <TableCell>
                        <Stack
                          direction="row"
                          spacing={0.5}
                          sx={{ alignItems: "center" }}
                        >
                          {schedule.status === "active" && (
                            <Button
                              size="small"
                              color="warning"
                              disabled={updatingId === schedule.id}
                              onClick={() =>
                                handleStatusChange(schedule.id, "paused")
                              }
                              startIcon={<PauseCircleOutlineRoundedIcon />}
                            >
                              Pause
                            </Button>
                          )}

                          {schedule.status === "paused" && (
                            <Button
                              size="small"
                              color="success"
                              disabled={updatingId === schedule.id}
                              onClick={() =>
                                handleStatusChange(schedule.id, "active")
                              }
                              startIcon={<PlayCircleOutlineRoundedIcon />}
                            >
                              Resume
                            </Button>
                          )}

                          {schedule.status !== "cancelled" &&
                            schedule.status !== "completed" && (
                              <Button
                                size="small"
                                color="error"
                                disabled={updatingId === schedule.id}
                                onClick={() =>
                                  handleStatusChange(schedule.id, "cancelled")
                                }
                                startIcon={<CancelOutlinedIcon />}
                              >
                                Cancel
                              </Button>
                            )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
        y
      </Card>
    </Box>
  );
}
