import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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

import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";

import { getAccounts } from "../services/accountService";

import { getTransfers, createTransfer } from "../services/transferService";

// Extract arrays from different possible API response formats.
const getArray = (response, key) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.[key])) return response[key];
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

// Format currency using Indian Rupees.
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
};

// Format dates for display.
const formatDate = (date) => {
  if (!date) return "-";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "-";

  return parsedDate.toLocaleDateString("en-IN");
};

const getErrorMessage = (error) => {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
};

export default function Transfers() {
  // Store account and transfer data.
  const [accounts, setAccounts] = useState([]);
  const [transfers, setTransfers] = useState([]);

  // Store loading and submission states.
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Store success and error messages.
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Store transfer form values.
  const [form, setForm] = useState({
    from_account_id: "",
    to_account_id: "",
    amount: "",
    transfer_date: new Date().toISOString().slice(0, 10),
    description: "",
  });

  // Load accounts and transfer history.
  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [accountsResponse, transfersResponse] = await Promise.all([
        getAccounts(),
        getTransfers(),
      ]);

      setAccounts(getArray(accountsResponse, "accounts"));
      setTransfers(getArray(transfersResponse, "transfers"));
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

  // Find the selected source account.
  const selectedFromAccount = accounts.find(
    (account) => String(account.id) === String(form.from_account_id),
  );

  // Find the selected destination account.
  const selectedToAccount = accounts.find(
    (account) => String(account.id) === String(form.to_account_id),
  );

  // Calculate account balance.
  const getBalance = (account) => {
    return Number(account?.current_balance ?? account?.opening_balance ?? 0);
  };

  // Calculate summary values.
  const totalBalance = accounts.reduce(
    (total, account) => total + getBalance(account),
    0,
  );

  const totalTransferred = transfers.reduce(
    (total, transfer) => total + Number(transfer.amount || 0),
    0,
  );

  // Submit a new account transfer.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const amount = Number(form.amount);

    // Validate source account.
    if (!form.from_account_id) {
      setError("Please select a source account.");
      return;
    }

    // Validate destination account.
    if (!form.to_account_id) {
      setError("Please select a destination account.");
      return;
    }

    // Prevent transferring to the same account.
    if (form.from_account_id === form.to_account_id) {
      setError("Source and destination accounts must be different.");
      return;
    }

    // Validate transfer amount.
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter a valid transfer amount.");
      return;
    }

    // Check source account balance.
    if (amount > getBalance(selectedFromAccount)) {
      setError("Insufficient balance in the source account.");
      return;
    }

    try {
      setSubmitting(true);

      await createTransfer({
        from_account_id: Number(form.from_account_id),
        to_account_id: Number(form.to_account_id),
        amount,
        transfer_date: form.transfer_date,
        description: form.description.trim(),
      });

      setSuccess("Money transferred successfully!");

      // Reset the form after a successful transfer.
      setForm({
        from_account_id: "",
        to_account_id: "",
        amount: "",
        transfer_date: new Date().toISOString().slice(0, 10),
        description: "",
      });

      // Refresh balances and transfer history.
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  // Display loading indicator.
  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="60vh"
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
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Transfers
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Transfer money between your accounts.
          </Typography>
        </Box>

        <SwapHorizRoundedIcon sx={{ fontSize: 42, color: "primary.main" }} />
      </Stack>

      {/* Error and success messages */}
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
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={2} alignItems="center">
                <AccountBalanceWalletRoundedIcon
                  color="primary"
                  sx={{ fontSize: 35 }}
                />

                <Box>
                  <Typography color="text.secondary" variant="body2">
                    Total Account Balance
                  </Typography>

                  <Typography variant="h5" fontWeight={700}>
                    {formatCurrency(totalBalance)}
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={2} alignItems="center">
                <ReceiptLongRoundedIcon color="success" sx={{ fontSize: 35 }} />

                <Box>
                  <Typography color="text.secondary" variant="body2">
                    Total Transfers
                  </Typography>

                  <Typography variant="h5" fontWeight={700}>
                    {transfers.length}
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={2} alignItems="center">
                <TrendingUpRoundedIcon
                  color="secondary"
                  sx={{ fontSize: 35 }}
                />

                <Box>
                  <Typography color="text.secondary" variant="body2">
                    Total Amount Transferred
                  </Typography>

                  <Typography variant="h5" fontWeight={700}>
                    {formatCurrency(totalTransferred)}
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Transfer form */}
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
            Make a Transfer
          </Typography>

          <Divider sx={{ mb: 3 }} />

          {accounts.length < 2 ? (
            <Alert severity="info">
              You need at least two accounts to make a transfer. Please create
              another account first.
            </Alert>
          ) : (
            <Box component="form" onSubmit={handleSubmit}>
              <Grid container spacing={2}>
                {/* Source account */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    required
                    label="From Account"
                    name="from_account_id"
                    value={form.from_account_id}
                    onChange={handleChange}
                  >
                    {accounts.map((account) => (
                      <MenuItem key={account.id} value={String(account.id)}>
                        {account.account_name} -{" "}
                        {formatCurrency(getBalance(account))}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                {/* Destination account */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    required
                    label="To Account"
                    name="to_account_id"
                    value={form.to_account_id}
                    onChange={handleChange}
                  >
                    {accounts
                      .filter(
                        (account) =>
                          String(account.id) !== form.from_account_id,
                      )
                      .map((account) => (
                        <MenuItem key={account.id} value={String(account.id)}>
                          {account.account_name}
                        </MenuItem>
                      ))}
                  </TextField>
                </Grid>

                {/* Amount */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    required
                    type="number"
                    label="Transfer Amount"
                    name="amount"
                    value={form.amount}
                    onChange={handleChange}
                    inputProps={{ min: 0.01, step: 0.01 }}
                  />
                </Grid>

                {/* Transfer date */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    required
                    type="date"
                    label="Transfer Date"
                    name="transfer_date"
                    value={form.transfer_date}
                    onChange={handleChange}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>

                {/* Description */}
                <Grid size={{ xs: 12 }}>
                  <TextField
                    fullWidth
                    multiline
                    rows={2}
                    label="Description"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Enter transfer description"
                  />
                </Grid>

                {/* Selected source account balance */}
                {selectedFromAccount && (
                  <Grid size={{ xs: 12 }}>
                    <Alert severity="info">
                      Available balance in{" "}
                      <strong>{selectedFromAccount.account_name}</strong>:{" "}
                      <strong>
                        {formatCurrency(getBalance(selectedFromAccount))}
                      </strong>
                    </Alert>
                  </Grid>
                )}

                {/* Submit button */}
                <Grid size={{ xs: 12 }}>
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    startIcon={<SwapHorizRoundedIcon />}
                    disabled={submitting}
                  >
                    {submitting ? "Processing..." : "Transfer Money"}
                  </Button>
                </Grid>
              </Grid>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Transfer history */}
      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
            Transfer History
          </Typography>

          <Divider sx={{ mb: 2 }} />

          {transfers.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 3 }}>
              No transfers found. Your transfer history will appear here.
            </Typography>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>From Account</TableCell>
                    <TableCell>To Account</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right">Amount</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {transfers.map((transfer) => (
                    <TableRow key={transfer.id} hover>
                      <TableCell>
                        {formatDate(transfer.transfer_date)}
                      </TableCell>

                      <TableCell>{transfer.from_account_name || "-"}</TableCell>

                      <TableCell>{transfer.to_account_name || "-"}</TableCell>

                      <TableCell>{transfer.description || "-"}</TableCell>

                      <TableCell align="right">
                        <Typography fontWeight={600}>
                          {formatCurrency(transfer.amount)}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
