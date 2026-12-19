import { createTheme } from "@mui/material/styles";

// Define the application's global design settings.
const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#2563EB",
    },
    secondary: {
      main: "#64748B",
    },
    success: {
      main: "#16A34A",
    },
    error: {
      main: "#DC2626",
    },
    background: {
      default: "#F5F7FB",
      paper: "#FFFFFF",
    },
    text: {
      primary: "#172033",
      secondary: "#718096",
    },
  },
  typography: {
    fontFamily: "'Inter', 'Roboto', sans-serif",
    h5: {
      fontWeight: 700,
    },
    h6: {
      fontWeight: 700,
    },
    button: {
      textTransform: "none",
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 12,
  },
});

// Export the theme for the complete application.
export default theme;
