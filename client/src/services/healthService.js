import api from "./api";

// Check whether the backend API is running.
export const checkBackendHealth = async () => {
  const response = await api.get("/health");

  return response.data;
};
