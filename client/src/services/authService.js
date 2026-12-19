import api from "./api";

// Register a new user.
export const registerUser = async (userData) => {
  const response = await api.post("/auth/register", userData);
  return response.data;
};

// Log in an existing user.
export const loginUser = async (credentials) => {
  const response = await api.post("/auth/login", credentials);
  return response.data;
};

// Get the authenticated user's profile.
export const getUserProfile = async () => {
  const response = await api.get("/auth/profile");
  return response.data;
};
