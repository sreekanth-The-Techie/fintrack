import { useState } from "react";
import { Box } from "@mui/material";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

function AppLayout({ children }) {
  // Track whether the mobile sidebar is open.
  const [mobileOpen, setMobileOpen] = useState(false);

  // Toggle the mobile navigation.
  const handleMenuClick = () => {
    setMobileOpen((previous) => !previous);
  };

  // Close the mobile navigation.
  const handleClose = () => {
    setMobileOpen(false);
  };

  return (
    <Box className="app-layout">
      <Sidebar mobileOpen={mobileOpen} onClose={handleClose} />

      <Box className="main-content">
        <Topbar onMenuClick={handleMenuClick} />

        <Box className="page-content">{children}</Box>
      </Box>
    </Box>
  );
}

export default AppLayout;
