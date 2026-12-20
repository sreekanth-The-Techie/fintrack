import api from "./api";

const downloadFile = (blob, fileName) => {
  const url = window.URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;

  document.body.appendChild(link);
  link.click();

  link.remove();
  window.URL.revokeObjectURL(url);
};

export const exportTransactionsCSV = async (filters = {}) => {
  const response = await api.get("/transactions/export/csv", {
    params: filters,
    responseType: "blob",
  });

  downloadFile(response.data, "fintrack-transactions.csv");
};

export const exportTransactionsPDF = async (filters = {}) => {
  const response = await api.get("/transactions/export/pdf", {
    params: filters,
    responseType: "blob",
  });

  downloadFile(response.data, "fintrack-transactions.pdf");
};
