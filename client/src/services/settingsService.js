import api from "./api";

export const updateProfile = async (profileData) => {
  const response = await api.patch("/auth/profile", profileData);
  return response.data;
};

export const changePassword = async (passwordData) => {
  const response = await api.patch("/auth/change-password", passwordData);
  return response.data;
};
