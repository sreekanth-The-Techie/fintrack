import axios from "axios";

// Create a reusable API instance.
const api = axios.create({
  baseURL: "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach the saved JWT to API requests.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("fintrack_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
