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
  FileDownloadRounded,
  PictureAsPdfRounded,
} from "@mui/icons-material";

import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "../services/transactionService";

import { getCategories } from "../services/categoryService";
import { getAccounts } from "../services/accountService";

import {
  exportTransactionsCSV,
  exportTransactionsPDF,
} from "../services/transactionExportService";

// Initial transaction form values.
const initialForm = {
  title: "",
  amount: "",
  type: "expense",
  category_id: "",
  account_id: "",
  transaction_date: new Date().toISOString().slice(0, 10),
  description: "",
};

function Transactions() {
  // Store transactions returned by the backend.
  const [transactions, setTransactions] = useState([]);

  // Store available categories.
  const [categories, setCategories] = useState([]);

  // Store available accounts.
  const [accounts, setAccounts] = useState([]);

  // Track loading state.
  const [loading, setLoading] = useState(true);

  // Store error messages.
  const [error, setError] = useState("");

  // Store search text.
  const [search, setSearch] = useState("");

  // Store selected transaction type filter.
  const [filterType, setFilterType] = useState("all");

  // Control add/edit dialog.
  const [dialogOpen, setDialogOpen] = useState(false);

  // Store transaction being edited.
  const [editingId, setEditingId] = useState(null);

  // Store transaction form values.
  const [form, setForm] = useState(initialForm);

  // Track form submission.
  const [saving, setSaving] = useState(false);

  // Track CSV/PDF export state.
  const [exporting, setExporting] = useState("");

  // Load transactions, categories and accounts.
  const loadPageData = async () => {
    try {
      setLoading(true);
      setError("");

      const [transactionResult, categoryResult, accountResult] =
        await Promise.all([getTransactions(), getCategories(), getAccounts()]);

      setTransactions(transactionResult.transactions || []);
      setCategories(categoryResult.categories || []);
      setAccounts(accountResult.accounts || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load transaction data.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Load initial page data.
  useEffect(() => {
    loadPageData();
  }, []);

  // Filter categories based on transaction type.
  const filteredCategories = useMemo(() => {
    return categories.filter((category) => category.type === form.type);
  }, [categories, form.type]);

  // Filter transactions by search and transaction type.
  const filteredTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        transaction.title?.toLowerCase().includes(searchValue) ||
        transaction.category_name?.toLowerCase().includes(searchValue) ||
        transaction.account_name?.toLowerCase().includes(searchValue);

      const matchesType =
        filterType === "all" || transaction.type === filterType;

      return matchesSearch && matchesType;
    });
  }, [transactions, search, filterType]);

  // Update form values.
  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
      ...(name === "type" ? { category_id: "" } : {}),
    }));
  };

  // Open dialog for creating a transaction.
  const handleAdd = () => {
    setEditingId(null);

    setForm({
      ...initialForm,
      account_id: accounts.length ? String(accounts[0].id) : "",
    });

    setDialogOpen(true);
  };

  // Open dialog for editing an existing transaction.
  const handleEdit = (transaction) => {
    setEditingId(transaction.id);

    setForm({
      title: transaction.title || "",
      amount: String(transaction.amount || ""),
      type: transaction.type,
      category_id: String(transaction.category_id || ""),
      account_id: String(transaction.account_id || ""),
      transaction_date: String(transaction.transaction_date).slice(0, 10),
      description: transaction.description || "",
    });

    setDialogOpen(true);
  };

  // Save a new transaction or update an existing one.
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!accounts.length) {
      setError("Please create an account before adding transactions.");
      return;
    }

    if (!form.account_id) {
      setError("Please select an account.");
      return;
    }

    if (!form.category_id) {
      setError("Please select a category.");
      return;
    }

    if (!form.amount || Number(form.amount) <= 0) {
      setError("Please enter a valid transaction amount.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const transactionData = {
        title: form.title.trim(),
        amount: Number(form.amount),
        type: form.type,
        category_id: Number(form.category_id),
        account_id: Number(form.account_id),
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

  // Delete a transaction after confirmation.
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

  // Export transactions as CSV.
  const handleExportCSV = async () => {
    try {
      setExporting("csv");
      setError("");

      const filters = filterType === "all" ? {} : { type: filterType };

      await exportTransactionsCSV(filters);
    } catch (err) {
      console.error("CSV export error:", err);
      setError("Unable to export CSV. Please try again.");
    } finally {
      setExporting("");
    }
  };

  // Export transactions as PDF.
  const handleExportPDF = async () => {
    try {
      setExporting("pdf");
      setError("");

      const filters = filterType === "all" ? {} : { type: filterType };

      await exportTransactionsPDF(filters);
    } catch (err) {
      console.error("PDF export error:", err);
      setError("Unable to export PDF. Please try again.");
    } finally {
      setExporting("");
    }
  };

  // Format amounts as Indian Rupees.
  const formatAmount = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(amount || 0));
  };

  // Format transaction dates.
  const formatDate = (date) => {
    if (!date) return "-";

    const dateValue = String(date).slice(0, 10);
    const [year, month, day] = dateValue.split("-");

    return `${day}-${month}-${year}`;
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page heading and action buttons. */}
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

        <Box
          sx={{
            display: "flex",
            gap: 1,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <Button
            variant="outlined"
            color="success"
            startIcon={<FileDownloadRounded />}
            onClick={handleExportCSV}
            disabled={Boolean(exporting)}
          >
            {exporting === "csv" ? "Exporting..." : "Export CSV"}
          </Button>

          <Button
            variant="outlined"
            color="error"
            startIcon={<PictureAsPdfRounded />}
            onClick={handleExportPDF}
            disabled={Boolean(exporting)}
          >
            {exporting === "pdf" ? "Exporting..." : "Export PDF"}
          </Button>

          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={handleAdd}
          >
            Add Transaction
          </Button>
        </Box>
      </Box>

      {/* Display backend errors. */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {/* Search and transaction type filter. */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <TextField
            fullWidth
            placeholder="Search by transaction, category or account..."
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

      {/* Transaction table. */}
      {loading ? (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            py: 8,
          }}
        >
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
                  <strong>Account</strong>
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
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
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

                    <TableCell>{transaction.account_name || "-"}</TableCell>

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
            {/* Transaction title. */}
            <TextField
              fullWidth
              required
              margin="normal"
              label="Transaction Title"
              name="title"
              value={form.title}
              onChange={handleFormChange}
            />

            {/* Transaction amount. */}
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
                htmlInput: {
                  min: 0.01,
                  step: 0.01,
                },
              }}
            />

            {/* Transaction type. */}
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

            {/* Transaction category. */}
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

            {/* Account selection. */}
            <FormControl fullWidth margin="normal" required>
              <InputLabel>Account</InputLabel>

              <Select
                name="account_id"
                value={form.account_id}
                label="Account"
                onChange={handleFormChange}
              >
                {accounts.map((account) => (
                  <MenuItem key={account.id} value={String(account.id)}>
                    {account.account_name} ({formatAmount(account.balance)})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Transaction date. */}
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
                inputLabel: {
                  shrink: true,
                },
              }}
            />

            {/* Transaction description. */}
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

            {/* Inform user when no accounts exist. */}
            {accounts.length === 0 && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                No accounts found. Please create an account before adding a
                transaction.
              </Alert>
            )}
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="contained"
              disabled={saving || accounts.length === 0}
            >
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
