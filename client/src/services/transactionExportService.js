import api from "./api";

export const exportTransactionsCSV = async (filters = {}) => {
  const response = await api.get("/transactions/export/csv", {
    params: filters,
    responseType: "blob",
  });

  return response.data;
};

export const exportTransactionsPDF = async (filters = {}) => {
  const response = await api.get("/transactions/export/pdf", {
    params: filters,
    responseType: "blob",
  });

  return response.data;
};
