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
  Paper,
  Snackbar,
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

import {
  SwapHorizRounded,
  AccountBalanceWalletRounded,
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  RefreshRounded,
} from "@mui/icons-material";

import { getAccounts } from "../services/accountService";

import { getTransfers, createTransfer } from "../services/transferService";

// Get today's date in local time.
const getToday = () => {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Initial transfer form.
const initialForm = {
  from_account_id: "",
  to_account_id: "",
  amount: "",
  transfer_date: getToday(),
  description: "",
};

// Format currency in Indian Rupees.
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
};

// Format transfer dates.
const formatDate = (dateValue) => {
  if (!dateValue) return "-";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function Transfers() {
  // Store account information.
  const [accounts, setAccounts] = useState([]);

  // Store transfer history.
  const [transfers, setTransfers] = useState([]);

  // Store form values.
  const [form, setForm] = useState(initialForm);

  // Track loading and submission.
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Store notification information.
  const [notification, setNotification] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  // Show success or error messages.
  const showNotification = (message, severity = "success") => {
    setNotification({
      open: true,
      message,
      severity,
    });
  };

  // Load accounts and transfer history.
  const loadPageData = async () => {
    try {
      setLoading(true);

      const [accountResult, transferResult] = await Promise.all([
        getAccounts(),
        getTransfers(),
      ]);

      if (accountResult.success) {
        setAccounts(accountResult.accounts || []);
      } else {
        setAccounts([]);
      }

      if (transferResult.success) {
        setTransfers(transferResult.transfers || []);
      } else {
        setTransfers([]);
      }
    } catch (error) {
      console.error("Load transfers page error:", error);

      showNotification(
        error.response?.data?.message ||
          "Unable to load accounts and transfer history.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  // Load data when the page opens.
  useEffect(() => {
    loadPageData();
  }, []);

  // Find the selected source account.
  const selectedSourceAccount = accounts.find(
    (account) => String(account.id) === String(form.from_account_id),
  );

  // Get the available balance of the source account.
  const availableBalance = Number(selectedSourceAccount?.current_balance || 0);

  // Update form fields.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

  // Submit a transfer.
  const handleSubmit = async (event) => {
    event.preventDefault();

    const fromId = Number(form.from_account_id);
    const toId = Number(form.to_account_id);
    const amount = Number(form.amount);

    // Validate source account.
    if (!form.from_account_id) {
      showNotification("Please select a source account.", "error");
      return;
    }

    // Validate destination account.
    if (!form.to_account_id) {
      showNotification("Please select a destination account.", "error");
      return;
    }

    // Prevent transfers to the same account.
    if (fromId === toId) {
      showNotification(
        "Source and destination accounts must be different.",
        "error",
      );
      return;
    }

    // Validate transfer amount.
    if (!Number.isFinite(amount) || amount <= 0 || amount >= 10000000000) {
      showNotification("Please enter a valid transfer amount.", "error");
      return;
    }

    // Check available balance before submitting.
    if (amount > availableBalance) {
      showNotification("Insufficient account balance.", "error");
      return;
    }

    // Validate transfer date.
    if (!form.transfer_date) {
      showNotification("Please select a transfer date.", "error");
      return;
    }

    // Prepare transfer data.
    const transferData = {
      from_account_id: fromId,
      to_account_id: toId,
      amount,
      transfer_date: form.transfer_date,
      description: form.description.trim(),
    };

    try {
      setSaving(true);

      // Call the backend transfer API.
      const result = await createTransfer(transferData);

      if (!result.success) {
        showNotification(
          result.message || "Unable to complete transfer.",
          "error",
        );
        return;
      }

      showNotification("Money transferred successfully.");

      // Reset the form.
      setForm(initialForm);

      // Refresh balances and transfer history.
      await loadPageData();
    } catch (error) {
      console.error("Create transfer error:", error);

      showNotification(
        error.response?.data?.message || "Unable to complete the transfer.",
        "error",
      );

      // Refresh balances in case the backend rejected the transfer.
      await loadPageData();
    } finally {
      setSaving(false);
    }
  };

  // Calculate total account balance.
  const totalBalance = accounts.reduce(
    (total, account) => total + Number(account.current_balance || 0),
    0,
  );

  // Calculate total amount transferred.
  const totalTransferred = transfers.reduce(
    (total, transfer) => total + Number(transfer.amount || 0),
    0,
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page heading. */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Account Transfers
          </Typography>

          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            Move money between your accounts and track your transfers.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          startIcon={<RefreshRounded />}
          onClick={loadPageData}
          disabled={loading}
        >
          Refresh
        </Button>
      </Stack>

      {/* Summary cards. */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <AccountBalanceWalletRounded color="primary" />

                <Box>
                  <Typography variant="body2" color="text.secondary">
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
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <SwapHorizRounded color="success" />

                <Box>
                  <Typography variant="body2" color="text.secondary">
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
          <Card sx={{ borderRadius: 3, height: "100%" }}>
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <ArrowUpwardRounded color="warning" />

                <Box>
                  <Typography variant="body2" color="text.secondary">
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

      {/* Transfer form. */}
      <Card sx={{ borderRadius: 3, mb: 3 }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ mb: 2.5 }}
          >
            <SwapHorizRounded color="primary" />

            <Typography variant="h6" fontWeight={700}>
              Transfer Money
            </Typography>
          </Stack>

          <Divider sx={{ mb: 3 }} />

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
              <CircularProgress />
            </Box>
          ) : accounts.length < 2 ? (
            <Alert severity="info">
              You need at least two accounts to transfer money. Please create
              another account in Accounts & Wallets.
            </Alert>
          ) : (
            <Box component="form" onSubmit={handleSubmit}>
              <Grid container spacing={2.5}>
                {/* Source account. */}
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
                        {formatCurrency(account.current_balance)}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                {/* Destination account. */}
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
                          String(account.id) !== String(form.from_account_id),
                      )
                      .map((account) => (
                        <MenuItem key={account.id} value={String(account.id)}>
                          {account.account_name}
                        </MenuItem>
                      ))}
                  </TextField>
                </Grid>

                {/* Available balance. */}
                {selectedSourceAccount && (
                  <Grid size={{ xs: 12 }}>
                    <Alert severity="info">
                      Available balance in{" "}
                      <strong>{selectedSourceAccount.account_name}</strong>:{" "}
                      <strong>{formatCurrency(availableBalance)}</strong>
                    </Alert>
                  </Grid>
                )}

                {/* Transfer amount. */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    required
                    type="number"
                    label="Transfer Amount (₹)"
                    name="amount"
                    value={form.amount}
                    onChange={handleChange}
                    inputProps={{
                      min: "0.01",
                      step: "0.01",
                    }}
                  />
                </Grid>

                {/* Transfer date. */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    required
                    type="date"
                    label="Transfer Date"
                    name="transfer_date"
                    value={form.transfer_date}
                    onChange={handleChange}
                    InputLabelProps={{
                      shrink: true,
                    }}
                  />
                </Grid>

                {/* Description. */}
                <Grid size={{ xs: 12 }}>
                  <TextField
                    fullWidth
                    label="Description"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Example: Monthly savings transfer"
                    multiline
                    rows={2}
                    inputProps={{
                      maxLength: 255,
                    }}
                  />
                </Grid>

                {/* Transfer button. */}
                <Grid size={{ xs: 12 }}>
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    startIcon={<SwapHorizRounded />}
                    disabled={saving}
                  >
                    {saving ? (
                      <CircularProgress size={23} color="inherit" />
                    ) : (
                      "Transfer Money"
                    )}
                  </Button>
                </Grid>
              </Grid>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Transfer history. */}
      <Card sx={{ borderRadius: 3 }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
            Transfer History
          </Typography>

          <Divider sx={{ mb: 2 }} />

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress />
            </Box>
          ) : transfers.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 5 }}>
              <SwapHorizRounded
                sx={{ fontSize: 50, color: "text.secondary", mb: 1 }}
              />

              <Typography variant="h6" fontWeight={600}>
                No transfers yet
              </Typography>

              <Typography color="text.secondary" variant="body2">
                Your account transfers will appear here.
              </Typography>
            </Box>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>
                      <strong>Date</strong>
                    </TableCell>

                    <TableCell>
                      <strong>From Account</strong>
                    </TableCell>

                    <TableCell>
                      <strong>To Account</strong>
                    </TableCell>

                    <TableCell>
                      <strong>Description</strong>
                    </TableCell>

                    <TableCell align="right">
                      <strong>Amount</strong>
                    </TableCell>

                    <TableCell align="center">
                      <strong>Status</strong>
                    </TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {transfers.map((transfer) => (
                    <TableRow key={transfer.id} hover>
                      <TableCell>
                        {formatDate(transfer.transfer_date)}
                      </TableCell>

                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <ArrowUpwardRounded color="error" fontSize="small" />

                          <Typography variant="body2">
                            {transfer.from_account_name}
                          </Typography>
                        </Stack>
                      </TableCell>

                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <ArrowDownwardRounded
                            color="success"
                            fontSize="small"
                          />

                          <Typography variant="body2">
                            {transfer.to_account_name}
                          </Typography>
                        </Stack>
                      </TableCell>

                      <TableCell>{transfer.description || "-"}</TableCell>

                      <TableCell align="right">
                        <Typography fontWeight={700}>
                          {formatCurrency(transfer.amount)}
                        </Typography>
                      </TableCell>

                      <TableCell align="center">
                        <Chip label="Completed" color="success" size="small" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {/* Notifications. */}
      <Snackbar
        open={notification.open}
        autoHideDuration={4000}
        onClose={() =>
          setNotification((previous) => ({
            ...previous,
            open: false,
          }))
        }
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
      >
        <Alert
          severity={notification.severity}
          variant="filled"
          onClose={() =>
            setNotification((previous) => ({
              ...previous,
              open: false,
            }))
          }
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Transfers;
