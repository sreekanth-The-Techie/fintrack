import { useDispatch } from "react-redux";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Box,
  Divider,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";

import {
  DashboardRounded,
  ReceiptLongRounded,
  AccountBalanceWalletRounded,
  WalletRounded,
  AnalyticsRounded,
  CategoryRounded,
  SettingsRounded,
  LogoutRounded,
  SwapHorizRounded,
  AutorenewRounded,
  CompareArrowsRounded,
  CloudUpload,
} from "@mui/icons-material";

import { logout } from "../../features/auth/authSlice";

const drawerWidth = 250;

// Sidebar navigation items.
const menuItems = [
  { label: "Dashboard", path: "/", icon: <DashboardRounded />, end: true },
  {
    label: "Transactions",
    path: "/transactions",
    icon: <ReceiptLongRounded />,
  },
  {
    label: "Accounts & Wallets",
    path: "/accounts",
    icon: <WalletRounded />,
  },
  {
    label: "Recurring Transactions",
    path: "/recurring-transactions",
    icon: <AutorenewRounded />,
  },
  {
    label: "Budgets",
    path: "/budgets",
    icon: <AccountBalanceWalletRounded />,
  },
  {
    label: "Transfers",
    path: "/transfers",
    icon: <SwapHorizRounded />,
  },
  {
    label: "Reconciliation",
    path: "/reconciliation",
    icon: <CompareArrowsRounded />,
  },
  {
    label: "Bank Statement Import",
    path: "/bank-statement-import",
    icon: <CloudUpload />,
  },
  { label: "Analytics", path: "/analytics", icon: <AnalyticsRounded /> },
  { label: "Categories", path: "/categories", icon: <CategoryRounded /> },
];

// Styling for the active navigation item.
const navStyles = {
  "&.active": {
    backgroundColor: "#E8F0FE",
    color: "#2563EB",
  },
  "&.active .MuiListItemIcon-root": {
    color: "#2563EB",
  },
};

function Sidebar({ mobileOpen, onClose }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Clear the session, close the mobile drawer and go to login.
  const handleLogout = () => {
    dispatch(logout());
    onClose?.();
    navigate("/login", { replace: true });
  };

  const sidebarContent = (
    <Box className="sidebar-content">
      <Box className="brand">
        <Box className="brand-icon">F</Box>
        <Box>
          <Typography variant="h6" className="brand-title">
            FinTrack
          </Typography>
          <Typography className="brand-subtitle">Finance Manager</Typography>
        </Box>
      </Box>

      <Typography className="menu-heading">MAIN MENU</Typography>

      <List className="sidebar-menu">
        {menuItems.map((item) => (
          <ListItemButton
            key={item.path}
            component={NavLink}
            to={item.path}
            end={item.end}
            onClick={onClose}
            className="nav-item"
            sx={navStyles}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>

      <Divider className="sidebar-divider" />

      <Typography className="menu-heading">PREFERENCES</Typography>

      <List>
        <ListItemButton
          component={NavLink}
          to="/settings"
          onClick={onClose}
          className="nav-item"
          sx={navStyles}
        >
          <ListItemIcon>
            <SettingsRounded />
          </ListItemIcon>
          <ListItemText primary="Settings" />
        </ListItemButton>

        <ListItemButton className="nav-item" onClick={handleLogout}>
          <ListItemIcon>
            <LogoutRounded />
          </ListItemIcon>
          <ListItemText primary="Logout" />
        </ListItemButton>
      </List>

      <Box className="sidebar-footer">
        <Typography variant="body2">FinTrack v1.0</Typography>
        <Typography variant="caption">Personal Finance Management</Typography>
      </Box>
    </Box>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <Drawer
        variant="permanent"
        className="desktop-drawer"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            boxSizing: "border-box",
          },
        }}
      >
        {sidebarContent}
      </Drawer>

      {/* Mobile sidebar */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onClose}
        className="mobile-drawer"
        ModalProps={{ keepMounted: true }}
        sx={{
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            boxSizing: "border-box",
          },
        }}
      >
        {sidebarContent}
      </Drawer>
    </>
  );
}

export default Sidebar;
