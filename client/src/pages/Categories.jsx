import { useEffect, useState } from "react";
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
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  AddRounded,
  EditRounded,
  DeleteOutlineRounded,
  CategoryRounded,
} from "@mui/icons-material";

import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../services/categoryService";

const initialForm = {
  name: "",
  type: "expense",
};

function Categories() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notification, setNotification] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const loadCategories = async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getCategories();
      setCategories(result.categories || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load categories.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openAddDialog = () => {
    setEditingId(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  const openEditDialog = (category) => {
    setEditingId(category.id);
    setForm({
      name: category.name,
      type: category.type,
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (saving) return;
    setDialogOpen(false);
    setEditingId(null);
    setForm(initialForm);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      setNotification({
        open: true,
        message: "Please enter a category name.",
        severity: "error",
      });
      return;
    }

    try {
      setSaving(true);

      if (editingId) {
        await updateCategory(editingId, {
          name: form.name.trim(),
          type: form.type,
        });
      } else {
        await createCategory({
          name: form.name.trim(),
          type: form.type,
        });
      }

      setNotification({
        open: true,
        message: editingId
          ? "Category updated successfully."
          : "Category created successfully.",
        severity: "success",
      });

      setDialogOpen(false);
      setEditingId(null);
      setForm(initialForm);
      await loadCategories();
    } catch (err) {
      setNotification({
        open: true,
        message: err.response?.data?.message || "Unable to save category.",
        severity: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${category.name}"?`,
    );

    if (!confirmed) return;

    try {
      await deleteCategory(category.id);

      setNotification({
        open: true,
        message: "Category deleted successfully.",
        severity: "success",
      });

      await loadCategories();
    } catch (err) {
      setNotification({
        open: true,
        message: err.response?.data?.message || "Unable to delete category.",
        severity: "error",
      });
    }
  };

  const incomeCategories = categories.filter(
    (category) => category.type === "income",
  );

  const expenseCategories = categories.filter(
    (category) => category.type === "expense",
  );

  const renderCategoryGroup = (title, items, type) => (
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 3,
        height: "100%",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="h6" fontWeight={700}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {items.length} categories
          </Typography>
        </Box>

        <Chip
          label={type === "income" ? "Income" : "Expense"}
          color={type === "income" ? "success" : "error"}
          size="small"
        />
      </Stack>

      <Stack spacing={1.2}>
        {items.map((category) => (
          <Box
            key={category.id}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
              p: 1.5,
              borderRadius: 2,
              bgcolor: "action.hover",
            }}
          >
            <Stack direction="row" spacing={1.2} alignItems="center">
              <CategoryRounded
                color={type === "income" ? "success" : "error"}
              />
              <Typography fontWeight={500}>{category.name}</Typography>
            </Stack>

            <Stack direction="row" spacing={0.5}>
              <IconButton
                size="small"
                aria-label={`Edit ${category.name}`}
                onClick={() => openEditDialog(category)}
              >
                <EditRounded fontSize="small" />
              </IconButton>

              <IconButton
                size="small"
                color="error"
                aria-label={`Delete ${category.name}`}
                onClick={() => handleDelete(category)}
              >
                <DeleteOutlineRounded fontSize="small" />
              </IconButton>
            </Stack>
          </Box>
        ))}

        {items.length === 0 && (
          <Typography color="text.secondary" sx={{ py: 3 }}>
            No categories added yet.
          </Typography>
        )}
      </Stack>
    </Paper>
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Categories
          </Typography>
          <Typography color="text.secondary">
            Organize your income and expenses.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={openAddDialog}
        >
          Add Category
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "repeat(2, minmax(0, 1fr))",
            },
            gap: 2.5,
          }}
        >
          {renderCategoryGroup("Income Categories", incomeCategories, "income")}

          {renderCategoryGroup(
            "Expense Categories",
            expenseCategories,
            "expense",
          )}
        </Box>
      )}

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="xs">
        <DialogTitle>
          {editingId ? "Edit Category" : "Add Category"}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Category Name"
              fullWidth
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              autoFocus
            />

            <TextField
              select
              label="Category Type"
              fullWidth
              value={form.type}
              onChange={(event) =>
                setForm({ ...form, type: event.target.value })
              }
            >
              <MenuItem value="income">Income</MenuItem>
              <MenuItem value="expense">Expense</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button onClick={closeDialog} disabled={saving}>
            Cancel
          </Button>

          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : editingId ? "Update" : "Create"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={notification.open}
        autoHideDuration={4000}
        onClose={() => setNotification({ ...notification, open: false })}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={notification.severity}
          onClose={() => setNotification({ ...notification, open: false })}
          variant="filled"
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Categories;
