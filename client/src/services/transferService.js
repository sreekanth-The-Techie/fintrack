import api from "./api";

// Fetch all transfers.
export const getTransfers = async () => {
  const response = await api.get("/transfers");
  return response.data;
};

// Create a new transfer.
export const createTransfer = async (transferData) => {
  const response = await api.post("/transfers", transferData);
  return response.data;
};

// Fetch one transfer.
export const getTransferById = async (id) => {
  const response = await api.get(`/transfers/${id}`);
  return response.data;
};
