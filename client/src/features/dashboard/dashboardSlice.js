import { createSlice } from "@reduxjs/toolkit";

// Initial dashboard information for our first UI version.
const initialState = {
  balance: 85450,
  income: 125000,
  expenses: 39550,
  savings: 85450,
  transactions: [
    {
      id: 1,
      title: "Monthly Salary",
      category: "Salary",
      date: "2026-12-01",
      amount: 85000,
      type: "income",
    },
    {
      id: 2,
      title: "House Rent",
      category: "Housing",
      date: "2026-12-03",
      amount: 15000,
      type: "expense",
    },
    {
      id: 3,
      title: "Grocery Shopping",
      category: "Food",
      date: "2026-12-05",
      amount: 4500,
      type: "expense",
    },
    {
      id: 4,
      title: "Freelance Project",
      category: "Freelance",
      date: "2026-12-08",
      amount: 40000,
      type: "income",
    },
    {
      id: 5,
      title: "Electricity Bill",
      category: "Utilities",
      date: "2026-12-10",
      amount: 2500,
      type: "expense",
    },
  ],
};

// Create the dashboard Redux slice.
const dashboardSlice = createSlice({
  name: "dashboard",
  initialState,
  reducers: {},
});

// Export the reducer for the Redux store.
export default dashboardSlice.reducer;
