import api from "./api";

// Fetch analytics for a selected month and trend period.
export const getAnalytics = async (month, months = 6) => {
  const response = await api.get("/analytics", {
    params: {
      month,
      months,
    },
  });

  return response.data;
};
