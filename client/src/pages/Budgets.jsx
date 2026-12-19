import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  LinearProgress,
  Divider,
} from "@mui/material";

import {
  AddRounded,
  DeleteOutlineRounded,
  EditOutlined,
  AccountBalanceWalletRounded,
  ReceiptLongRounded,
} from "@mui/icons-material";

import {
  getBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
} from "../services/budgetService";

import { getCategories } from "../services/categoryService";

// Get the current month in YYYY-MM format.
const getCurrentMonth = () => {
  return new Date().toISOString().slice(0, 7);
};

// Initial budget form values.
const initialForm = {
  category_id: "",
  amount: "",
  budget_month: getCurrentMonth(),
};

// Format currency in Indian Rupees.
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
};

// Format the budget month.
const formatMonth = (month) => {
  if (!month) return "-";

  const [year, monthNumber] = String(month).slice(0, 7).split("-");

  return new Date(Number(year), Number(monthNumber) - 1, 1).toLocaleDateString(
    "en-IN",
    {
      month: "long",
      year: "numeric",
    },
  );
};

// Format a transaction date without timezone shifting.
const formatDate = (date) => {
  if (!date) return "-";

  const dateValue = String(date).slice(0, 10);
  const [year, month, day] = dateValue.split("-");

  if (!year || !month || !day) return dateValue;

  return `${day}-${month}-${year}`;
};

// Normalize transaction details returned by MySQL.
const parseTransactions = (transactions) => {
  if (!transactions) return [];

  if (Array.isArray(transactions)) {
    return transactions;
  }

  if (typeof transactions === "string") {
    try {
      const parsed = JSON.parse(transactions);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
};

// Calculate the spending status for a budget.
const getBudgetStatus = (budget) => {
  const amount = Number(budget.amount);
  const spent = Number(budget.spent);

  const percentage = amount > 0 ? (spent / amount) * 100 : 0;

  let color = "success";

  if (percentage >= 100) {
    color = "error";
  } else if (percentage >= 80) {
    color = "warning";
  }

  return {
    percentage: Math.min(percentage, 100),
    actualPercentage: percentage,
    color,
    remaining: amount - spent,
  };
};

function Budgets() {
  // Store budgets returned by the backend.
  const [budgets, setBudgets] = useState([]);

  // Store expense categories.
  const [categories, setCategories] = useState([]);

  // Track loading.
  const [loading, setLoading] = useState(true);

  // Store API errors.
  const [error, setError] = useState("");

  // Control the add/edit dialog.
  const [dialogOpen, setDialogOpen] = useState(false);

  // Store the budget currently being edited.
  const [editingId, setEditingId] = useState(null);

  // Store budget form values.
  const [form, setForm] = useState(initialForm);

  // Track form submission.
  const [saving, setSaving] = useState(false);

  // Load budgets and categories from the backend.
  const loadBudgetData = async () => {
    try {
      setLoading(true);
      setError("");

      const [budgetResult, categoryResult] = await Promise.all([
        getBudgets(),
        getCategories(),
      ]);

      setBudgets(budgetResult.budgets || []);

      // Only expense categories can have budgets.
      setCategories(
        (categoryResult.categories || []).filter(
          (category) => category.type === "expense",
        ),
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load budget information.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Load data when the page opens.
  useEffect(() => {
    loadBudgetData();
  }, []);

  // Calculate summary values.
  const summary = useMemo(() => {
    const totalBudget = budgets.reduce(
      (total, budget) => total + Number(budget.amount),
      0,
    );

    const totalSpent = budgets.reduce(
      (total, budget) => total + Number(budget.spent),
      0,
    );

    return {
      totalBudget,
      totalSpent,
      remaining: totalBudget - totalSpent,
    };
  }, [budgets]);

  // Update form fields.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

  // Open the dialog for creating a budget.
  const handleAdd = () => {
    setEditingId(null);
    setForm({
      ...initialForm,
      budget_month: getCurrentMonth(),
    });
    setDialogOpen(true);
  };

  // Open the dialog for editing a budget.
  const handleEdit = (budget) => {
    setEditingId(budget.id);

    setForm({
      category_id: String(budget.category_id),
      amount: String(budget.amount),
      budget_month: String(budget.budget_month).slice(0, 7),
    });

    setDialogOpen(true);
  };

  // Create or update a budget.
  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const budgetData = {
        category_id: Number(form.category_id),
        amount: Number(form.amount),
        budget_month: form.budget_month,
      };

      if (editingId) {
        await updateBudget(editingId, budgetData);
      } else {
        await createBudget(budgetData);
      }

      setDialogOpen(false);
      setEditingId(null);
      setForm(initialForm);

      await loadBudgetData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save the budget.");
    } finally {
      setSaving(false);
    }
  };

  // Delete a budget after confirmation.
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this budget?",
    );

    if (!confirmed) return;

    try {
      setError("");
      await deleteBudget(id);
      await loadBudgetData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete the budget.");
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page heading and create button. */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Budgets
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Plan your monthly spending and track your expenses.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={handleAdd}
        >
          Create Budget
        </Button>
      </Stack>

      {/* Display errors. */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Budget summary cards. */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ height: "100%", borderRadius: 3 }}>
            <CardContent>
              <Typography color="text.secondary" variant="body2">
                Total Budget
              </Typography>

              <Typography variant="h5" fontWeight={700} sx={{ mt: 1 }}>
                {formatCurrency(summary.totalBudget)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ height: "100%", borderRadius: 3 }}>
            <CardContent>
              <Typography color="text.secondary" variant="body2">
                Total Spent
              </Typography>

              <Typography
                variant="h5"
                fontWeight={700}
                color="error.main"
                sx={{ mt: 1 }}
              >
                {formatCurrency(summary.totalSpent)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ height: "100%", borderRadius: 3 }}>
            <CardContent>
              <Typography color="text.secondary" variant="body2">
                Remaining Budget
              </Typography>

              <Typography
                variant="h5"
                fontWeight={700}
                color={summary.remaining < 0 ? "error.main" : "success.main"}
                sx={{ mt: 1 }}
              >
                {formatCurrency(summary.remaining)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Loading state. */}
      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : budgets.length === 0 ? (
        // Empty state.
        <Card sx={{ borderRadius: 3, textAlign: "center", py: 6 }}>
          <CardContent>
            <AccountBalanceWalletRounded
              sx={{ fontSize: 50, color: "text.secondary", mb: 1 }}
            />

            <Typography variant="h6" fontWeight={600}>
              No budgets created yet
            </Typography>

            <Typography color="text.secondary" sx={{ mt: 1, mb: 2 }}>
              Create your first monthly spending budget.
            </Typography>

            <Button variant="contained" onClick={handleAdd}>
              Create Your First Budget
            </Button>
          </CardContent>
        </Card>
      ) : (
        // Display budget cards.
        <Grid container spacing={2}>
          {budgets.map((budget) => {
            const status = getBudgetStatus(budget);
            const transactions = parseTransactions(budget.transactions);

            return (
              <Grid key={budget.id} size={{ xs: 12, md: 6, xl: 4 }}>
                <Card sx={{ height: "100%", borderRadius: 3 }}>
                  <CardContent>
                    {/* Budget category and actions. */}
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="flex-start"
                    >
                      <Box>
                        <Typography variant="h6" fontWeight={700}>
                          {budget.category_name}
                        </Typography>

                        <Typography variant="body2" color="text.secondary">
                          {formatMonth(budget.budget_month)}
                        </Typography>
                      </Box>

                      <Stack direction="row">
                        <IconButton
                          color="primary"
                          aria-label="Edit budget"
                          onClick={() => handleEdit(budget)}
                        >
                          <EditOutlined />
                        </IconButton>

                        <IconButton
                          color="error"
                          aria-label="Delete budget"
                          onClick={() => handleDelete(budget.id)}
                        >
                          <DeleteOutlineRounded />
                        </IconButton>
                      </Stack>
                    </Stack>

                    {/* Spending progress. */}
                    <Box sx={{ mt: 3, mb: 1 }}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Typography variant="body2" color="text.secondary">
                          Budget usage
                        </Typography>

                        <Typography
                          fontWeight={700}
                          color={`${status.color}.main`}
                        >
                          {Math.round(status.actualPercentage)}%
                        </Typography>
                      </Stack>

                      <LinearProgress
                        variant="determinate"
                        value={status.percentage}
                        color={status.color}
                        sx={{
                          height: 10,
                          borderRadius: 5,
                          mt: 1,
                        }}
                      />
                    </Box>

                    {/* Budget financial details. */}
                    <Stack spacing={1} sx={{ mt: 3 }}>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography color="text.secondary" variant="body2">
                          Monthly limit
                        </Typography>

                        <Typography fontWeight={600}>
                          {formatCurrency(budget.amount)}
                        </Typography>
                      </Stack>

                      <Stack direction="row" justifyContent="space-between">
                        <Typography color="text.secondary" variant="body2">
                          Total spent
                        </Typography>

                        <Typography fontWeight={600}>
                          {formatCurrency(budget.spent)}
                        </Typography>
                      </Stack>

                      <Stack direction="row" justifyContent="space-between">
                        <Typography color="text.secondary" variant="body2">
                          {status.remaining < 0 ? "Over budget" : "Remaining"}
                        </Typography>

                        <Typography
                          fontWeight={700}
                          color={
                            status.remaining < 0 ? "error.main" : "success.main"
                          }
                        >
                          {formatCurrency(Math.abs(status.remaining))}
                        </Typography>
                      </Stack>
                    </Stack>

                    <Divider sx={{ my: 2.5 }} />

                    {/* Individual transaction details. */}
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      sx={{ mb: 2 }}
                    >
                      <ReceiptLongRounded color="action" />

                      <Typography variant="subtitle1" fontWeight={700}>
                        Where did you spend?
                      </Typography>
                    </Stack>

                    {transactions.length === 0 ? (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ py: 1 }}
                      >
                        No expenses recorded for this budget yet.
                      </Typography>
                    ) : (
                      <Stack spacing={1.5}>
                        {transactions
                          .sort((a, b) =>
                            String(b.transaction_date).localeCompare(
                              String(a.transaction_date),
                            ),
                          )
                          .map((transaction) => (
                            <Box
                              key={transaction.id}
                              sx={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 2,
                                pb: 1.5,
                                borderBottom: "1px solid",
                                borderColor: "divider",
                              }}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <Typography
                                  variant="body2"
                                  fontWeight={600}
                                  noWrap
                                >
                                  {transaction.title}
                                </Typography>

                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  display="block"
                                >
                                  {formatDate(transaction.transaction_date)}
                                </Typography>

                                {transaction.description && (
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    display="block"
                                    sx={{
                                      overflowWrap: "anywhere",
                                    }}
                                  >
                                    {transaction.description}
                                  </Typography>
                                )}
                              </Box>

                              <Typography
                                variant="body2"
                                fontWeight={700}
                                color="error.main"
                                sx={{ whiteSpace: "nowrap" }}
                              >
                                -{formatCurrency(transaction.amount)}
                              </Typography>
                            </Box>
                          ))}
                      </Stack>
                    )}

                    {/* Budget warning messages. */}
                    {status.actualPercentage >= 100 && (
                      <Alert severity="error" sx={{ mt: 2 }}>
                        You have exceeded this budget.
                      </Alert>
                    )}

                    {status.actualPercentage >= 80 &&
                      status.actualPercentage < 100 && (
                        <Alert severity="warning" sx={{ mt: 2 }}>
                          You are approaching your budget limit.
                        </Alert>
                      )}
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Create and edit budget dialog. */}
      <Dialog
        open={dialogOpen}
        onClose={() => !saving && setDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={handleSubmit}>
          <DialogTitle>
            {editingId ? "Edit Budget" : "Create Monthly Budget"}
          </DialogTitle>

          <DialogContent>
            <FormControl fullWidth margin="normal" required>
              <InputLabel>Expense Category</InputLabel>

              <Select
                name="category_id"
                value={form.category_id}
                label="Expense Category"
                onChange={handleChange}
              >
                {categories.map((category) => (
                  <MenuItem key={category.id} value={category.id}>
                    {category.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              fullWidth
              required
              margin="normal"
              label="Monthly Budget Amount (₹)"
              name="amount"
              type="number"
              value={form.amount}
              onChange={handleChange}
              slotProps={{
                htmlInput: { min: 0.01, step: 0.01 },
              }}
            />

            <TextField
              fullWidth
              required
              margin="normal"
              label="Budget Month"
              name="budget_month"
              type="month"
              value={form.budget_month}
              onChange={handleChange}
              slotProps={{
                inputLabel: { shrink: true },
              }}
            />
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="contained"
              disabled={saving || categories.length === 0}
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Budget"
                  : "Save Budget"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}

export default Budgets;
