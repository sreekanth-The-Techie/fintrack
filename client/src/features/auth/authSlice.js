import { createSlice } from "@reduxjs/toolkit";

// Restore the saved session when the application starts.
const savedUser = localStorage.getItem("fintrack_user");
const savedToken = localStorage.getItem("fintrack_token");

const initialState = {
  user: savedUser ? JSON.parse(savedUser) : null,
  token: savedToken || null,
  isAuthenticated: Boolean(savedToken),
};

const authSlice = createSlice({
  name: "auth",
  initialState,

  reducers: {
    // Save the authenticated user's session.
    setCredentials: (state, action) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;

      localStorage.setItem(
        "fintrack_user",
        JSON.stringify(action.payload.user),
      );

      localStorage.setItem("fintrack_token", action.payload.token);
    },

    // Clear the current user's session.
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;

      localStorage.removeItem("fintrack_user");
      localStorage.removeItem("fintrack_token");
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;

export default authSlice.reducer;
