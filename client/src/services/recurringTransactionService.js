import api from "./api";

export const getRecurringTransactions = async () => {
  const response = await api.get("/recurring-transactions");
  return response.data;
};

export const createRecurringTransaction = async (data) => {
  const response = await api.post("/recurring-transactions", data);
  return response.data;
};

export const updateRecurringStatus = async (id, status) => {
  const response = await api.patch(`/recurring-transactions/${id}/status`, {
    status,
  });

  return response.data;
};
