import api from "./api";

export const uploadBankStatement = async (accountId, file) => {
  const formData = new FormData();

  formData.append("account_id", accountId);
  formData.append("file", file);

  const response = await api.post("/bank-statements/upload", formData, {
    headers: {
      "Content-Type": undefined,
    },
  });

  return response.data;
};

export const getBankStatementReview = async (importId) => {
  const response = await api.get(`/bank-statements/${importId}/review`);

  return response.data;
};

export const updateBankStatementRow = async (importId, rowId, data) => {
  const response = await api.patch(
    `/bank-statements/${importId}/rows/${rowId}`,
    data,
  );

  return response.data;
};

export const confirmBankStatementImport = async (importId) => {
  const response = await api.post(`/bank-statements/${importId}/confirm`);

  return response.data;
};

export const getBankStatementImports = async () => {
  const response = await api.get("/bank-statements");
  return response.data;
};
