import api from "./api";

// Fetch all budgets for the logged-in user.
export const getBudgets = async () => {
  const response = await api.get("/budgets");
  return response.data;
};

// Create a new budget.
export const createBudget = async (budgetData) => {
  const response = await api.post("/budgets", budgetData);
  return response.data;
};

// Update an existing budget.
export const updateBudget = async (id, budgetData) => {
  const response = await api.put(`/budgets/${id}`, budgetData);
  return response.data;
};

// Delete a budget.
export const deleteBudget = async (id) => {
  const response = await api.delete(`/budgets/${id}`);
  return response.data;
};
