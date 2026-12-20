import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Avatar,
  Box,
  InputBase,
  Badge,
} from "@mui/material";

import {
  MenuRounded,
  NotificationsNoneRounded,
  SearchRounded,
} from "@mui/icons-material";

function Topbar({ onMenuClick }) {
  return (
    <AppBar position="sticky" className="topbar" elevation={0}>
      <Toolbar className="topbar-toolbar">
        <IconButton className="mobile-menu-button" onClick={onMenuClick}>
          <MenuRounded />
        </IconButton>

        <Typography className="topbar-title">Finance Overview</Typography>
        <Typography className="topbar-title">
          Built By - Sreekanth-The-Techie
        </Typography>

        <Box className="topbar-actions">
          <Box className="search-box">
            <SearchRounded fontSize="small" />
            <InputBase placeholder="Search anything..." />
          </Box>

          <IconButton>
            <Badge badgeContent={2} color="error">
              <NotificationsNoneRounded />
            </Badge>
          </IconButton>

          <Avatar className="profile-avatar">SA</Avatar>

          <Box className="profile-info">
            <Typography variant="body2" fontWeight={600}>
              Sreekanth
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Personal Account
            </Typography>
          </Box>
        </Box>
      </Toolbar>
    </AppBar>
  );
}

export default Topbar;
