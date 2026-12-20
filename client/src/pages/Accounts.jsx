import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import {
  AddRounded,
  AccountBalanceWalletRounded,
  EditRounded,
  DeleteRounded,
  RefreshRounded,
} from "@mui/icons-material";

import {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
} from "../services/accountService";

// Available account types.
const ACCOUNT_TYPES = [
  { value: "cash", label: "Cash" },
  { value: "savings", label: "Savings Account" },
  { value: "current", label: "Current Account" },
  { value: "digital_wallet", label: "Digital Wallet" },
  { value: "other", label: "Other" },
];

// Initial form values.
const initialForm = {
  account_name: "",
  account_type: "cash",
  opening_balance: "0",
};

// Format amounts as Indian Rupees.
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
};

function Accounts() {
  // Store the user's accounts.
  const [accounts, setAccounts] = useState([]);

  // Track page loading.
  const [loading, setLoading] = useState(true);

  // Track form submission.
  const [saving, setSaving] = useState(false);

  // Control the add/edit dialog.
  const [dialogOpen, setDialogOpen] = useState(false);

  // Store the account currently being edited.
  const [editingAccount, setEditingAccount] = useState(null);

  // Store form values.
  const [form, setForm] = useState(initialForm);

  // Store success and error messages.
  const [notification, setNotification] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  // Display a notification.
  const showNotification = (message, severity = "success") => {
    setNotification({
      open: true,
      message,
      severity,
    });
  };

  // Fetch accounts from the backend.
  const loadAccounts = async () => {
    try {
      setLoading(true);

      const result = await getAccounts();

      if (result.success) {
        setAccounts(result.accounts || []);
      } else {
        showNotification(result.message || "Unable to load accounts.", "error");
      }
    } catch (error) {
      console.error("Load accounts error:", error);

      showNotification(
        error.response?.data?.message || "Unable to load accounts.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  // Load accounts when the page opens.
  useEffect(() => {
    loadAccounts();
  }, []);

  // Open the dialog for creating an account.
  const handleAddAccount = () => {
    setEditingAccount(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  // Open the dialog for editing an account.
  const handleEditAccount = (account) => {
    setEditingAccount(account);

    setForm({
      account_name: account.account_name || "",
      account_type: account.account_type || "cash",
      opening_balance: String(account.opening_balance ?? 0),
    });

    setDialogOpen(true);
  };

  // Close the dialog.
  const handleCloseDialog = () => {
    if (saving) return;

    setDialogOpen(false);
    setEditingAccount(null);
    setForm(initialForm);
  };

  // Update form values.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

  // Create or update an account.
  const handleSubmit = async (event) => {
    event.preventDefault();

    const accountName = form.account_name.trim();
    const openingBalance = Number(form.opening_balance);

    // Validate the account name.
    if (!accountName) {
      showNotification("Please enter an account name.", "error");
      return;
    }

    // Validate the opening balance.
    if (
      form.opening_balance === "" ||
      !Number.isFinite(openingBalance) ||
      Math.abs(openingBalance) >= 10000000000
    ) {
      showNotification("Please enter a valid opening balance.", "error");
      return;
    }

    // Prepare the API request.
    const accountData = {
      account_name: accountName,
      account_type: form.account_type,
      opening_balance: openingBalance,
    };

    try {
      setSaving(true);

      if (editingAccount) {
        // Update the existing account.
        await updateAccount(editingAccount.id, accountData);

        showNotification("Account updated successfully.");
      } else {
        // Create a new account.
        await createAccount(accountData);

        showNotification("Account created successfully.");
      }

      // Close the dialog and refresh account data.
      setDialogOpen(false);
      setEditingAccount(null);
      setForm(initialForm);

      await loadAccounts();
    } catch (error) {
      console.error("Save account error:", error);

      showNotification(
        error.response?.data?.message || "Unable to save account.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete an account.
  const handleDeleteAccount = async (account) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${account.account_name}"?`,
    );

    if (!confirmed) return;

    try {
      await deleteAccount(account.id);

      showNotification("Account deleted successfully.");

      await loadAccounts();
    } catch (error) {
      console.error("Delete account error:", error);

      showNotification(
        error.response?.data?.message || "Unable to delete account.",
        "error",
      );
    }
  };

  // Close the notification.
  const handleCloseNotification = () => {
    setNotification((previous) => ({
      ...previous,
      open: false,
    }));
  };

  // Calculate the total current balance across all accounts.
  const totalBalance = accounts.reduce(
    (total, account) => total + Number(account.current_balance || 0),
    0,
  );

  // Get a readable account type.
  const getAccountTypeLabel = (type) => {
    return ACCOUNT_TYPES.find((item) => item.value === type)?.label || type;
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Page heading and action buttons. */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          mb: 3,
          justifyContent: "space-between",
          alignItems: { xs: "stretch", sm: "center" },
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Accounts & Wallets
          </Typography>

          <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
            Manage your cash, bank accounts and digital wallets.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RefreshRounded />}
            onClick={loadAccounts}
            disabled={loading}
          >
            Refresh
          </Button>

          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={handleAddAccount}
          >
            Add Account
          </Button>
        </Stack>
      </Stack>

      {/* Total balance card. */}
      <Card
        sx={{
          mb: 3,
          borderRadius: 3,
          color: "white",
          background: "linear-gradient(135deg, #1565c0, #4527a0)",
        }}
      >
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <AccountBalanceWalletRounded sx={{ fontSize: 42 }} />

            <Box>
              <Typography variant="body2" sx={{ opacity: 0.85 }}>
                Total Balance Across Accounts
              </Typography>

              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {formatCurrency(totalBalance)}
              </Typography>

              <Typography variant="caption" sx={{ opacity: 0.85 }}>
                {accounts.length} account(s)
              </Typography>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      {/* Account list heading. */}
      <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>
        Your Accounts
      </Typography>

      {/* Loading indicator. */}
      {loading ? (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            py: 6,
          }}
        >
          <CircularProgress />
        </Box>
      ) : accounts.length === 0 ? (
        // Empty state.
        <Card sx={{ borderRadius: 3 }}>
          <CardContent sx={{ textAlign: "center", py: 6 }}>
            <AccountBalanceWalletRounded
              sx={{ fontSize: 55, color: "text.secondary", mb: 1 }}
            />

            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              No accounts found
            </Typography>

            <Typography sx={{ mb: 2, color: "text.secondary" }}>
              Add your first account to start tracking your money.
            </Typography>

            <Button
              variant="contained"
              startIcon={<AddRounded />}
              onClick={handleAddAccount}
            >
              Add Your First Account
            </Button>
          </CardContent>
        </Card>
      ) : (
        // Display account cards.
        <Grid container spacing={2}>
          {accounts.map((account) => (
            <Grid key={account.id} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card
                sx={{
                  height: "100%",
                  borderRadius: 3,
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <CardContent>
                  <Stack
                    direction="row"
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <Stack direction="row" spacing={1.5}>
                      <AccountBalanceWalletRounded
                        color="primary"
                        sx={{ fontSize: 32 }}
                      />

                      <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          {account.account_name}
                        </Typography>

                        <Chip
                          size="small"
                          label={getAccountTypeLabel(account.account_type)}
                          sx={{ mt: 0.5 }}
                        />
                      </Box>
                    </Stack>

                    <Stack direction="row">
                      <IconButton
                        size="small"
                        color="primary"
                        aria-label="Edit account"
                        onClick={() => handleEditAccount(account)}
                      >
                        <EditRounded fontSize="small" />
                      </IconButton>

                      <IconButton
                        size="small"
                        color="error"
                        aria-label="Delete account"
                        onClick={() => handleDeleteAccount(account)}
                      >
                        <DeleteRounded fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Stack>

                  <Divider sx={{ my: 2 }} />

                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Current Balance
                  </Typography>

                  {/* IMPORTANT: Backend returns current_balance. */}
                  <Typography
                    variant="h5"
                    sx={{ mt: 0.5, mb: 2, fontWeight: 700 }}
                  >
                    {formatCurrency(account.current_balance)}
                  </Typography>

                  <Stack
                    direction="row"
                    sx={{ justifyContent: "space-between" }}
                  >
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary" }}
                    >
                      Opening Balance
                    </Typography>

                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatCurrency(account.opening_balance)}
                    </Typography>
                  </Stack>

                  <Stack
                    direction="row"
                    sx={{ mt: 1, justifyContent: "space-between" }}
                  >
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary" }}
                    >
                      Transaction Balance
                    </Typography>

                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatCurrency(account.transaction_balance)}
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Add/Edit Account Dialog. */}
      <Dialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={handleSubmit}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {editingAccount ? "Edit Account" : "Add New Account"}
          </DialogTitle>

          <DialogContent>
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              <TextField
                fullWidth
                required
                label="Account Name"
                name="account_name"
                value={form.account_name}
                onChange={handleChange}
                placeholder="Example: HDFC Savings"
              />

              <FormControl fullWidth required>
                <InputLabel id="account-type-label">Account Type</InputLabel>

                <Select
                  labelId="account-type-label"
                  name="account_type"
                  value={form.account_type}
                  label="Account Type"
                  onChange={handleChange}
                >
                  {ACCOUNT_TYPES.map((type) => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                fullWidth
                required
                type="number"
                label="Opening Balance (₹)"
                name="opening_balance"
                value={form.opening_balance}
                onChange={handleChange}
                slotProps={{
                  htmlInput: {
                    step: "0.01",
                  },
                }}
                helperText="Enter the initial amount available in this account."
              />
            </Stack>
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={handleCloseDialog}
              disabled={saving}
              color="inherit"
            >
              Cancel
            </Button>

            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? (
                <CircularProgress size={22} color="inherit" />
              ) : editingAccount ? (
                "Update Account"
              ) : (
                "Create Account"
              )}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Success and error notifications. */}
      <Snackbar
        open={notification.open}
        autoHideDuration={4000}
        onClose={handleCloseNotification}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
      >
        <Alert
          severity={notification.severity}
          variant="filled"
          onClose={handleCloseNotification}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Accounts;
