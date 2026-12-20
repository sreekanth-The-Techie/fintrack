import React, { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

import {
  CloudUpload,
  CheckCircle,
  Refresh,
  Visibility,
} from "@mui/icons-material";

import {
  uploadBankStatement,
  getBankStatementReview,
  updateBankStatementRow,
  confirmBankStatementImport,
  getBankStatementImports,
} from "../services/bankStatementService";

import { getAccounts } from "../services/accountService";

const BankStatementImport = () => {
  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [file, setFile] = useState(null);

  const [imports, setImports] = useState([]);
  const [importId, setImportId] = useState(null);
  const [importData, setImportData] = useState(null);

  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    loadAccounts();
    loadImportHistory();
  }, []);

  // Load accounts
  const loadAccounts = async () => {
    try {
      const response = await getAccounts();

      const accountList = Array.isArray(response)
        ? response
        : response.accounts || [];

      setAccounts(accountList);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load accounts.");
    }
  };

  // Load import history
  const loadImportHistory = async () => {
    try {
      setLoading(true);

      const response = await getBankStatementImports();

      setImports(response.imports || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load import history.");
    } finally {
      setLoading(false);
    }
  };

  // Select CSV file
  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    setError("");
    setSuccess("");
    setFile(null);

    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setError("Please select a CSV file.");
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError("File size must not exceed 5 MB.");
      return;
    }

    setFile(selectedFile);
  };

  // Upload statement
  const handleUpload = async () => {
    if (!selectedAccount || !file) {
      setError("Please select an account and CSV file.");
      return;
    }

    try {
      setUploading(true);
      setError("");
      setSuccess("");
      setResult(null);

      const response = await uploadBankStatement(selectedAccount, file);

      setSuccess(
        `${file.name} uploaded successfully. ${response.totalRows} transactions found.`,
      );

      setFile(null);
      setSelectedAccount("");

      await loadImportHistory();

      // Open the newly uploaded statement for review
      await loadReview(response.importId);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to upload bank statement.",
      );
    } finally {
      setUploading(false);
    }
  };

  // Open a statement for review
  const loadReview = async (id) => {
    try {
      setLoading(true);
      setError("");
      setSuccess("");
      setResult(null);

      const response = await getBankStatementReview(id);

      setImportId(id);
      setImportData(response.import);
      setRows(response.rows || []);
      setCategories(response.categories || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load transaction review.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Assign category
  const handleCategoryChange = async (rowId, categoryId) => {
    try {
      setError("");
      setSuccess("");

      await updateBankStatementRow(importId, rowId, {
        action: "assign_category",
        category_id: Number(categoryId),
      });

      setRows((previousRows) =>
        previousRows.map((row) =>
          row.id === rowId
            ? {
                ...row,
                category_id: Number(categoryId),
                match_status: "pending",
              }
            : row,
        ),
      );

      setSuccess("Category assigned successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to assign category.");
    }
  };

  // Ignore transaction
  const handleIgnore = async (rowId) => {
    try {
      setError("");
      setSuccess("");

      await updateBankStatementRow(importId, rowId, {
        action: "ignore",
      });

      setRows((previousRows) =>
        previousRows.map((row) =>
          row.id === rowId
            ? {
                ...row,
                category_id: null,
                match_status: "ignored",
              }
            : row,
        ),
      );

      setSuccess("Transaction ignored successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to ignore transaction.");
    }
  };

  // Confirm import
  const handleConfirmImport = async () => {
    const pendingRows = rows.filter((row) => row.match_status === "pending");

    const missingCategories = pendingRows.filter((row) => !row.category_id);

    if (missingCategories.length > 0) {
      setError("Please assign categories to all pending transactions.");
      return;
    }

    if (pendingRows.length === 0) {
      setError("There are no transactions available to import.");
      return;
    }

    const confirmed = window.confirm(
      `Import ${pendingRows.length} transactions into FinTrack?`,
    );

    if (!confirmed) return;

    try {
      setConfirming(true);
      setError("");
      setSuccess("");

      const response = await confirmBankStatementImport(importId);

      setResult(response);
      setSuccess(response.message || "Import completed successfully.");

      await loadReview(importId);
      await loadImportHistory();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to confirm import.");
    } finally {
      setConfirming(false);
    }
  };

  const pendingCount = rows.filter(
    (row) => row.match_status === "pending",
  ).length;

  const ignoredCount = rows.filter(
    (row) => row.match_status === "ignored",
  ).length;

  const getCategoriesByType = (type) =>
    categories.filter((category) => category.type === type);

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "completed":
      case "imported":
        return "success";
      case "failed":
      case "error":
        return "error";
      case "review":
      case "processing":
        return "warning";
      case "duplicate":
        return "secondary";
      default:
        return "default";
    }
  };

  const resetReview = () => {
    setImportId(null);
    setImportData(null);
    setRows([]);
    setCategories([]);
    setResult(null);
    setError("");
    setSuccess("");
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack spacing={3}>
        {/* Page heading */}
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Bank Statement Import
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Upload, review and import your bank transactions.
          </Typography>
        </Box>

        {error && (
          <Alert severity="error" onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" onClose={() => setSuccess("")}>
            {success}
          </Alert>
        )}

        {/* Upload section */}
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6" fontWeight={600} mb={2}>
              Upload New Statement
            </Typography>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 5 }}>
                <FormControl fullWidth>
                  <InputLabel>Select Account</InputLabel>

                  <Select
                    value={selectedAccount}
                    label="Select Account"
                    onChange={(event) => setSelectedAccount(event.target.value)}
                  >
                    {accounts.map((account) => (
                      <MenuItem key={account.id} value={account.id}>
                        {account.account_name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, md: 7 }}>
                <Button
                  component="label"
                  variant="outlined"
                  fullWidth
                  startIcon={<CloudUpload />}
                  sx={{ height: 56 }}
                >
                  {file ? file.name : "Choose CSV File"}

                  <input
                    type="file"
                    hidden
                    accept=".csv,text/csv"
                    onChange={handleFileChange}
                  />
                </Button>
              </Grid>

              {file && (
                <Grid size={{ xs: 12 }}>
                  <Alert severity="info">Selected file: {file.name}</Alert>
                </Grid>
              )}

              <Grid size={{ xs: 12 }}>
                <Button
                  variant="contained"
                  startIcon={<CloudUpload />}
                  onClick={handleUpload}
                  disabled={uploading || !selectedAccount || !file}
                >
                  {uploading ? "Uploading..." : "Upload Statement"}
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Import history */}
        <Card variant="outlined">
          <CardContent>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              sx={{
                justifyContent: "space-between",
                alignItems: { xs: "stretch", sm: "center" },
                mb: 2,
              }}
              spacing={2}
            >
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Import History
                </Typography>

                <Typography variant="body2" color="text.secondary">
                  View your previously uploaded bank statements.
                </Typography>
              </Box>

              <Button
                startIcon={<Refresh />}
                onClick={loadImportHistory}
                disabled={loading}
              >
                Refresh History
              </Button>
            </Stack>

            {loading && imports.length === 0 ? (
              <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
                <CircularProgress />
              </Box>
            ) : (
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>File Name</TableCell>
                      <TableCell>Account</TableCell>
                      <TableCell>Upload Date</TableCell>
                      <TableCell>Total Rows</TableCell>
                      <TableCell>Imported</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Action</TableCell>
                    </TableRow>
                  </TableHead>

                  <TableBody>
                    {imports.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Typography fontWeight={500}>
                            {item.file_name}
                          </Typography>
                        </TableCell>

                        <TableCell>{item.account_name}</TableCell>

                        <TableCell>{formatDate(item.created_at)}</TableCell>

                        <TableCell>{item.total_rows}</TableCell>

                        <TableCell>{item.imported_rows}</TableCell>

                        <TableCell>
                          <Chip
                            size="small"
                            label={item.status}
                            color={getStatusColor(item.status)}
                          />
                        </TableCell>

                        <TableCell>
                          <Button
                            size="small"
                            startIcon={<Visibility />}
                            onClick={() => loadReview(item.id)}
                          >
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}

                    {imports.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} align="center">
                          No bank statements uploaded yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>

        {/* Selected import review */}
        {importId && importData && (
          <Card variant="outlined">
            <CardContent>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: "stretch", sm: "center" },
                  mb: 2,
                }}
                spacing={2}
              >
                <Box>
                  <Typography variant="h6" fontWeight={600}>
                    Review Transactions
                  </Typography>

                  <Typography color="text.secondary" variant="body2">
                    {importData.file_name} · Import #{importId}
                  </Typography>
                </Box>

                <Stack direction="row" spacing={1}>
                  <Button
                    startIcon={<Refresh />}
                    onClick={() => loadReview(importId)}
                    disabled={loading}
                  >
                    Refresh
                  </Button>

                  <Button variant="outlined" onClick={resetReview}>
                    Close Review
                  </Button>
                </Stack>
              </Stack>

              <Grid container spacing={2} mb={3}>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="h5" fontWeight={700}>
                      {importData.total_rows}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      Total Rows
                    </Typography>
                  </Paper>
                </Grid>

                <Grid size={{ xs: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="h5" fontWeight={700}>
                      {pendingCount}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      Pending
                    </Typography>
                  </Paper>
                </Grid>

                <Grid size={{ xs: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="h5" fontWeight={700}>
                      {importData.imported_rows || 0}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      Imported
                    </Typography>
                  </Paper>
                </Grid>

                <Grid size={{ xs: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="h5" fontWeight={700}>
                      {ignoredCount}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      Ignored
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>

              {loading ? (
                <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
                  <CircularProgress />
                </Box>
              ) : (
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Date</TableCell>
                        <TableCell>Description</TableCell>
                        <TableCell>Amount</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Category</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell>Action</TableCell>
                      </TableRow>
                    </TableHead>

                    <TableBody>
                      {rows.map((row) => {
                        const editable = ["pending", "ignored"].includes(
                          row.match_status,
                        );

                        return (
                          <TableRow key={row.id}>
                            <TableCell>
                              {formatDate(row.transaction_date)}
                            </TableCell>

                            <TableCell>{row.description}</TableCell>

                            <TableCell>
                              ₹{Number(row.amount).toLocaleString("en-IN")}
                            </TableCell>

                            <TableCell>
                              <Chip
                                size="small"
                                label={row.type}
                                color={
                                  row.type === "income" ? "success" : "error"
                                }
                              />
                            </TableCell>

                            <TableCell sx={{ minWidth: 180 }}>
                              <FormControl
                                fullWidth
                                size="small"
                                disabled={
                                  !editable || importData.status !== "review"
                                }
                              >
                                <Select
                                  displayEmpty
                                  value={row.category_id || ""}
                                  onChange={(event) =>
                                    handleCategoryChange(
                                      row.id,
                                      event.target.value,
                                    )
                                  }
                                >
                                  <MenuItem value="" disabled>
                                    Select category
                                  </MenuItem>

                                  {getCategoriesByType(row.type).map(
                                    (category) => (
                                      <MenuItem
                                        key={category.id}
                                        value={category.id}
                                      >
                                        {category.name}
                                      </MenuItem>
                                    ),
                                  )}
                                </Select>
                              </FormControl>
                            </TableCell>

                            <TableCell>
                              <Chip
                                size="small"
                                label={row.match_status}
                                color={getStatusColor(row.match_status)}
                              />
                            </TableCell>

                            <TableCell>
                              {editable && importData.status === "review" && (
                                <Button
                                  size="small"
                                  color="error"
                                  onClick={() => handleIgnore(row.id)}
                                >
                                  Ignore
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}

                      {rows.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={7} align="center">
                            No transactions found.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              <Divider sx={{ my: 3 }} />

              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="flex-end"
                spacing={2}
              >
                <Button
                  variant="contained"
                  color="success"
                  startIcon={<CheckCircle />}
                  onClick={handleConfirmImport}
                  disabled={
                    confirming ||
                    loading ||
                    importData.status !== "review" ||
                    pendingCount === 0 ||
                    rows.some(
                      (row) =>
                        row.match_status === "pending" && !row.category_id,
                    )
                  }
                >
                  {confirming ? "Importing..." : "Confirm & Import"}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        )}

        {result && (
          <Alert severity="success">
            Import completed. Imported: {result.importedRows ?? 0}, Duplicates:{" "}
            {result.duplicateRows ?? 0}, Ignored: {result.ignoredRows ?? 0}.
          </Alert>
        )}
      </Stack>
    </Box>
  );
};

export default BankStatementImport;
