import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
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
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import {
  AddRounded,
  DeleteOutlineRounded,
  EditOutlined,
  SearchRounded,
} from "@mui/icons-material";

import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "../services/transactionService";

import { getCategories } from "../services/categoryService";

const initialForm = {
  title: "",
  amount: "",
  type: "expense",
  category_id: "",
  transaction_date: new Date().toISOString().slice(0, 10),
  description: "",
};

function Transactions() {
  // Store the transactions returned by the backend.
  const [transactions, setTransactions] = useState([]);

  // Store the available categories returned by the backend.
  const [categories, setCategories] = useState([]);

  // Track whether the page is loading.
  const [loading, setLoading] = useState(true);

  // Store any error message.
  const [error, setError] = useState("");

  // Store the search text.
  const [search, setSearch] = useState("");

  // Store the selected transaction type filter.
  const [filterType, setFilterType] = useState("all");

  // Control whether the add/edit dialog is open.
  const [dialogOpen, setDialogOpen] = useState(false);

  // Store the transaction currently being edited.
  const [editingId, setEditingId] = useState(null);

  // Store the form values.
  const [form, setForm] = useState(initialForm);

  // Track form submission.
  const [saving, setSaving] = useState(false);

  // Load transactions and categories when the page opens.
  const loadPageData = async () => {
    try {
      setLoading(true);
      setError("");

      const [transactionResult, categoryResult] = await Promise.all([
        getTransactions(),
        getCategories(),
      ]);

      setTransactions(transactionResult.transactions || []);
      setCategories(categoryResult.categories || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load transaction data.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Run the initial data-loading function.
  useEffect(() => {
    loadPageData();
  }, []);

  // Filter categories based on the selected transaction type.
  const filteredCategories = useMemo(() => {
    return categories.filter((category) => category.type === form.type);
  }, [categories, form.type]);

  // Filter transactions using the search text and selected type.
  const filteredTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      const matchesSearch =
        transaction.title?.toLowerCase().includes(search.toLowerCase()) ||
        transaction.category_name?.toLowerCase().includes(search.toLowerCase());

      const matchesType =
        filterType === "all" || transaction.type === filterType;

      return matchesSearch && matchesType;
    });
  }, [transactions, search, filterType]);

  // Update a form field when the user types or selects a value.
  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
      ...(name === "type" ? { category_id: "" } : {}),
    }));
  };

  // Open the dialog for creating a new transaction.
  const handleAdd = () => {
    setEditingId(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  // Open the dialog and load an existing transaction into the form.
  const handleEdit = (transaction) => {
    setEditingId(transaction.id);

    setForm({
      title: transaction.title || "",
      amount: transaction.amount || "",
      type: transaction.type,
      category_id: transaction.category_id || "",
      transaction_date: String(transaction.transaction_date).slice(0, 10),
      description: transaction.description || "",
    });

    setDialogOpen(true);
  };

  // Save a new transaction or update an existing one.
  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const transactionData = {
        title: form.title.trim(),
        amount: Number(form.amount),
        type: form.type,
        category_id: Number(form.category_id),
        transaction_date: form.transaction_date,
        description: form.description.trim(),
      };

      if (editingId) {
        await updateTransaction(editingId, transactionData);
      } else {
        await createTransaction(transactionData);
      }

      setDialogOpen(false);
      setForm(initialForm);
      setEditingId(null);

      await loadPageData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save the transaction.",
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete a transaction after asking for confirmation.
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this transaction?",
    );

    if (!confirmed) return;

    try {
      setError("");
      await deleteTransaction(id);
      await loadPageData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to delete the transaction.",
      );
    }
  };

  // Format transaction amounts as Indian Rupees.
  const formatAmount = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(amount));
  };

  // Display dates in a readable Indian date format.
  const formatDate = (date) => {
    if (!date) return "-";

    const dateValue = String(date).slice(0, 10);
    const [year, month, day] = dateValue.split("-");

    return `${day}-${month}-${year}`;
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page heading and add button. */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          mb: 3,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Transactions
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Manage your income and expenses.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={handleAdd}
        >
          Add Transaction
        </Button>
      </Box>

      {/* Display backend errors. */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Search field and transaction type filter. */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <TextField
            fullWidth
            placeholder="Search by transaction or category..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <SearchRounded sx={{ mr: 1, color: "text.secondary" }} />
                ),
              },
            }}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <FormControl fullWidth>
            <InputLabel>Transaction Type</InputLabel>
            <Select
              value={filterType}
              label="Transaction Type"
              onChange={(event) => setFilterType(event.target.value)}
            >
              <MenuItem value="all">All Transactions</MenuItem>
              <MenuItem value="income">Income</MenuItem>
              <MenuItem value="expense">Expense</MenuItem>
            </Select>
          </FormControl>
        </Grid>
      </Grid>

      {/* Show a loading indicator while data is loading. */}
      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <TableContainer component={Paper} sx={{ borderRadius: 3 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>
                  <strong>Title</strong>
                </TableCell>
                <TableCell>
                  <strong>Category</strong>
                </TableCell>
                <TableCell>
                  <strong>Date</strong>
                </TableCell>
                <TableCell>
                  <strong>Type</strong>
                </TableCell>
                <TableCell align="right">
                  <strong>Amount</strong>
                </TableCell>
                <TableCell align="center">
                  <strong>Actions</strong>
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                    <Typography color="text.secondary">
                      No transactions found.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransactions.map((transaction) => (
                  <TableRow key={transaction.id} hover>
                    <TableCell>
                      <Typography fontWeight={600}>
                        {transaction.title}
                      </Typography>

                      {transaction.description && (
                        <Typography variant="caption" color="text.secondary">
                          {transaction.description}
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell>{transaction.category_name || "-"}</TableCell>

                    <TableCell>
                      {formatDate(transaction.transaction_date)}
                    </TableCell>

                    <TableCell>
                      <Chip
                        size="small"
                        label={transaction.type}
                        color={
                          transaction.type === "income" ? "success" : "error"
                        }
                      />
                    </TableCell>

                    <TableCell align="right">
                      <Typography
                        fontWeight={600}
                        color={
                          transaction.type === "income"
                            ? "success.main"
                            : "error.main"
                        }
                      >
                        {transaction.type === "income" ? "+" : "-"}
                        {formatAmount(transaction.amount)}
                      </Typography>
                    </TableCell>

                    <TableCell align="center">
                      <IconButton
                        color="primary"
                        aria-label="Edit transaction"
                        onClick={() => handleEdit(transaction)}
                      >
                        <EditOutlined />
                      </IconButton>

                      <IconButton
                        color="error"
                        aria-label="Delete transaction"
                        onClick={() => handleDelete(transaction.id)}
                      >
                        <DeleteOutlineRounded />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Add and edit transaction dialog. */}
      <Dialog
        open={dialogOpen}
        onClose={() => !saving && setDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={handleSubmit}>
          <DialogTitle>
            {editingId ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>

          <DialogContent>
            <TextField
              fullWidth
              required
              margin="normal"
              label="Transaction Title"
              name="title"
              value={form.title}
              onChange={handleFormChange}
            />

            <TextField
              fullWidth
              required
              margin="normal"
              label="Amount"
              name="amount"
              type="number"
              value={form.amount}
              onChange={handleFormChange}
              slotProps={{
                htmlInput: { min: 0.01, step: 0.01 },
              }}
            />

            <FormControl fullWidth margin="normal" required>
              <InputLabel>Type</InputLabel>
              <Select
                name="type"
                value={form.type}
                label="Type"
                onChange={handleFormChange}
              >
                <MenuItem value="income">Income</MenuItem>
                <MenuItem value="expense">Expense</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth margin="normal" required>
              <InputLabel>Category</InputLabel>
              <Select
                name="category_id"
                value={form.category_id}
                label="Category"
                onChange={handleFormChange}
              >
                {filteredCategories.map((category) => (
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
              label="Transaction Date"
              name="transaction_date"
              type="date"
              value={form.transaction_date}
              onChange={handleFormChange}
              slotProps={{
                inputLabel: { shrink: true },
              }}
            />

            <TextField
              fullWidth
              margin="normal"
              label="Description"
              name="description"
              multiline
              rows={3}
              value={form.description}
              onChange={handleFormChange}
            />
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>

            <Button type="submit" variant="contained" disabled={saving}>
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Transaction"
                  : "Save Transaction"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}

export default Transactions;
