const { pool } = require("../config/db");

// Get all income and expense categories.
const getCategories = async (req, res) => {
  try {
    const [categories] = await pool.execute(
      "SELECT id, name, type FROM categories ORDER BY type ASC, name ASC",
    );

    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    console.error("Get categories error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch categories.",
    });
  }
};

// Create a new category.
const createCategory = async (req, res) => {
  try {
    const { name, type } = req.body;

    // Validate the category name.
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Category name is required.",
      });
    }

    // Only income and expense categories are allowed.
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Category type must be income or expense.",
      });
    }

    const trimmedName = name.trim();

    // Check whether the category already exists.
    const [existing] = await pool.execute(
      "SELECT id FROM categories WHERE LOWER(name) = LOWER(?) AND type = ?",
      [trimmedName, type],
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This category already exists.",
      });
    }

    // Insert the new category.
    const [result] = await pool.execute(
      "INSERT INTO categories (name, type) VALUES (?, ?)",
      [trimmedName, type],
    );

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      category: {
        id: result.insertId,
        name: trimmedName,
        type,
      },
    });
  } catch (error) {
    console.error("Create category error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create category.",
    });
  }
};

// Update an existing category.
const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, type } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Category name is required.",
      });
    }

    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Category type must be income or expense.",
      });
    }

    const [categoryRows] = await pool.execute(
      "SELECT id, name, type FROM categories WHERE id = ?",
      [id],
    );

    if (categoryRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    // Prevent changing the type if the category is already in use.
    const [transactionRows] = await pool.execute(
      "SELECT COUNT(*) AS total FROM transactions WHERE category_id = ?",
      [id],
    );

    const [budgetRows] = await pool.execute(
      "SELECT COUNT(*) AS total FROM budgets WHERE category_id = ?",
      [id],
    );

    const isInUse =
      Number(transactionRows[0].total) > 0 || Number(budgetRows[0].total) > 0;

    if (isInUse && categoryRows[0].type !== type) {
      return res.status(400).json({
        success: false,
        message:
          "You cannot change the category type because it is linked to transactions or budgets.",
      });
    }

    const trimmedName = name.trim();

    // Prevent duplicate category names within the same type.
    const [duplicates] = await pool.execute(
      "SELECT id FROM categories WHERE LOWER(name) = LOWER(?) AND type = ? AND id != ?",
      [trimmedName, type, id],
    );

    if (duplicates.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Another category with this name already exists.",
      });
    }

    await pool.execute(
      "UPDATE categories SET name = ?, type = ? WHERE id = ?",
      [trimmedName, type, id],
    );

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
    });
  } catch (error) {
    console.error("Update category error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update category.",
    });
  }
};

// Delete a category only if it is not being used.
const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    const [categoryRows] = await pool.execute(
      "SELECT id FROM categories WHERE id = ?",
      [id],
    );

    if (categoryRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    const [transactionRows] = await pool.execute(
      "SELECT COUNT(*) AS total FROM transactions WHERE category_id = ?",
      [id],
    );

    const [budgetRows] = await pool.execute(
      "SELECT COUNT(*) AS total FROM budgets WHERE category_id = ?",
      [id],
    );

    if (
      Number(transactionRows[0].total) > 0 ||
      Number(budgetRows[0].total) > 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This category cannot be deleted because it is linked to transactions or budgets.",
      });
    }

    await pool.execute("DELETE FROM categories WHERE id = ?", [id]);

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    console.error("Delete category error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to delete category.",
    });
  }
};

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
