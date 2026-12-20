import api from "./api";

// Retrieve reconciliation history.
export const getReconciliations = async () => {
  const response = await api.get("/reconciliations");
  return response.data;
};

// Create a reconciliation.
export const createReconciliation = async (reconciliationData) => {
  const response = await api.post("/reconciliations", reconciliationData);

  return response.data;
};
