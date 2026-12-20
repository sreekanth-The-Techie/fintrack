import { useEffect, useMemo, useState } from "react";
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

import {
  AccountBalanceWallet,
  Add,
  Refresh,
  CompareArrows,
} from "@mui/icons-material";

import { getAccounts } from "../services/accountService";
import {
  getReconciliations,
  createReconciliation,
} from "../services/reconciliationService";

const today = new Date().toISOString().slice(0, 10);

const getArray = (response, key) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.[key])) return response[key];
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

const Reconciliation = () => {
  const [accounts, setAccounts] = useState([]);
  const [history, setHistory] = useState([]);

  const [accountId, setAccountId] = useState("");
  const [statementBalance, setStatementBalance] = useState("");
  const [statementDate, setStatementDate] = useState(today);
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [accountResponse, historyResponse] = await Promise.all([
        getAccounts(),
        getReconciliations(),
      ]);

      const accountList = getArray(accountResponse, "accounts");
      const historyList = getArray(historyResponse, "reconciliations");

      setAccounts(accountList);
      setHistory(historyList);

      if (!accountId && accountList.length > 0) {
        setAccountId(String(accountList[0].id));
      }
    } catch (err) {
      console.error("RECONCILIATION LOAD ERROR:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load accounts or reconciliation history.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedAccount = accounts.find(
    (account) => String(account.id) === String(accountId),
  );

  const systemBalance = Number(
    selectedAccount?.current_balance ?? selectedAccount?.opening_balance ?? 0,
  );

  const difference = useMemo(() => {
    if (statementBalance === "" || !Number.isFinite(Number(statementBalance))) {
      return null;
    }

    return Number((Number(statementBalance) - systemBalance).toFixed(2));
  }, [statementBalance, systemBalance]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!accountId) {
      setError("Please select an account.");
      return;
    }

    if (statementBalance === "" || !Number.isFinite(Number(statementBalance))) {
      setError("Please enter a valid statement balance.");
      return;
    }

    if (!statementDate) {
      setError("Please select the statement date.");
      return;
    }

    try {
      setSaving(true);

      const response = await createReconciliation({
        account_id: Number(accountId),
        statement_balance: Number(statementBalance),
        statement_date: statementDate,
        notes: notes.trim(),
      });

      setSuccess(response.message || "Reconciliation saved successfully.");

      setStatementBalance("");
      setStatementDate(today);
      setNotes("");

      await loadData();
    } catch (err) {
      console.error("CREATE RECONCILIATION ERROR:", err);

      setError(
        err.response?.data?.message || "Failed to create reconciliation.",
      );
    } finally {
      setSaving(false);
    }
  };

  const totalReconciliations = history.length;

  const matchedCount = history.filter(
    (item) => Number(item.difference) === 0,
  ).length;

  const unmatchedCount = totalReconciliations - matchedCount;

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: "50vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        mb={3}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Account Reconciliation
          </Typography>

          <Typography color="text.secondary" mt={0.5}>
            Compare your FinTrack balances with your bank statements.
          </Typography>
        </Box>

        <Button variant="outlined" startIcon={<Refresh />} onClick={loadData}>
          Refresh
        </Button>
      </Stack>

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

      <Grid container spacing={2} mb={3}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center">
                <AccountBalanceWallet color="primary" />
                <Typography color="text.secondary">
                  Total Reconciliations
                </Typography>
              </Stack>

              <Typography variant="h4" fontWeight={700} mt={1}>
                {totalReconciliations}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography color="text.secondary">Matched</Typography>

              <Typography variant="h4" color="success.main" fontWeight={700}>
                {matchedCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 4 }}>
          <Card>
            <CardContent>
              <Typography color="text.secondary">Differences Found</Typography>

              <Typography variant="h4" color="warning.main" fontWeight={700}>
                {unmatchedCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack direction="row" spacing={1} alignItems="center" mb={2}>
            <CompareArrows color="primary" />
            <Typography variant="h6" fontWeight={700}>
              New Reconciliation
            </Typography>
          </Stack>

          <Divider sx={{ mb: 3 }} />

          {accounts.length === 0 ? (
            <Alert severity="info">
              No accounts found. Create an account before reconciling.
            </Alert>
          ) : (
            <Box component="form" onSubmit={handleSubmit}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    label="Select Account"
                    value={accountId}
                    onChange={(event) => setAccountId(event.target.value)}
                  >
                    {accounts.map((account) => (
                      <MenuItem key={account.id} value={String(account.id)}>
                        {account.account_name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    label="Statement Date"
                    type="date"
                    value={statementDate}
                    onChange={(event) => setStatementDate(event.target.value)}
                    slotProps={{
                      inputLabel: { shrink: true },
                    }}
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    label="FinTrack System Balance"
                    value={formatCurrency(systemBalance)}
                    slotProps={{
                      input: {
                        readOnly: true,
                      },
                    }}
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    required
                    type="number"
                    label="Actual Statement Balance"
                    value={statementBalance}
                    onChange={(event) =>
                      setStatementBalance(event.target.value)
                    }
                    slotProps={{
                      htmlInput: {
                        step: "0.01",
                      },
                    }}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <TextField
                    fullWidth
                    multiline
                    rows={2}
                    label="Notes (Optional)"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Add reconciliation notes..."
                  />
                </Grid>

                {difference !== null && (
                  <Grid size={{ xs: 12 }}>
                    <Alert severity={difference === 0 ? "success" : "warning"}>
                      <Typography fontWeight={700}>
                        Difference: {formatCurrency(difference)}
                      </Typography>

                      {difference === 0
                        ? "Your balances match."
                        : difference > 0
                          ? "Your statement balance is higher than FinTrack."
                          : "Your statement balance is lower than FinTrack."}
                    </Alert>
                  </Grid>
                )}

                <Grid size={{ xs: 12 }}>
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<Add />}
                    disabled={saving || !accounts.length}
                  >
                    {saving ? "Saving..." : "Save Reconciliation"}
                  </Button>
                </Grid>
              </Grid>
            </Box>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} mb={2}>
            Reconciliation History
          </Typography>

          <Divider sx={{ mb: 2 }} />

          {history.length === 0 ? (
            <Alert severity="info">
              No reconciliation records available yet.
            </Alert>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Account</TableCell>
                    <TableCell>Statement Date</TableCell>
                    <TableCell align="right">System Balance</TableCell>
                    <TableCell align="right">Statement Balance</TableCell>
                    <TableCell align="right">Difference</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {history.map((item) => {
                    const itemDifference = Number(item.difference);

                    return (
                      <TableRow key={item.id} hover>
                        <TableCell>{item.account_name}</TableCell>

                        <TableCell>
                          {String(item.statement_date).slice(0, 10)}
                        </TableCell>

                        <TableCell align="right">
                          {formatCurrency(item.system_balance)}
                        </TableCell>

                        <TableCell align="right">
                          {formatCurrency(item.statement_balance)}
                        </TableCell>

                        <TableCell align="right">
                          {formatCurrency(itemDifference)}
                        </TableCell>

                        <TableCell>
                          <Chip
                            size="small"
                            label={
                              itemDifference === 0 ? "Matched" : "Difference"
                            }
                            color={itemDifference === 0 ? "success" : "warning"}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default Reconciliation;
