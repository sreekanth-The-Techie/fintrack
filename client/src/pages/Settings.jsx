import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { AccountCircleRounded, LockRounded } from "@mui/icons-material";

import { getUserProfile } from "../services/authService";
import { updateProfile, changePassword } from "../services/settingsService";

function Settings() {
  const [profile, setProfile] = useState({
    name: "",
    email: "",
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState("");

  const [notification, setNotification] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const showMessage = (message, severity = "success") => {
    setNotification({
      open: true,
      message,
      severity,
    });
  };

  // Load the current user's profile.
  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);

        const result = await getUserProfile();

        setProfile({
          name: result.user?.name || "",
          email: result.user?.email || "",
        });
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load your profile.");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  // Save profile changes.
  const handleProfileUpdate = async (event) => {
    event.preventDefault();

    if (!profile.name.trim() || !profile.email.trim()) {
      showMessage("Name and email are required.", "error");
      return;
    }

    try {
      setSavingProfile(true);

      const result = await updateProfile({
        name: profile.name.trim(),
        email: profile.email.trim(),
      });

      setProfile({
        name: result.user.name,
        email: result.user.email,
      });

      showMessage(result.message || "Profile updated successfully.");
    } catch (err) {
      showMessage(
        err.response?.data?.message || "Unable to update your profile.",
        "error",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // Change password after validating the form.
  const handlePasswordChange = async (event) => {
    event.preventDefault();

    if (
      !passwords.currentPassword ||
      !passwords.newPassword ||
      !passwords.confirmPassword
    ) {
      showMessage("Please complete all password fields.", "error");
      return;
    }

    if (passwords.newPassword.length < 8) {
      showMessage("New password must contain at least 8 characters.", "error");
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      showMessage("New passwords do not match.", "error");
      return;
    }

    try {
      setSavingPassword(true);

      const result = await changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });

      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      showMessage(result.message || "Password changed successfully.");
    } catch (err) {
      showMessage(
        err.response?.data?.message || "Unable to change your password.",
        "error",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 900 }}>
      <Typography variant="h4" fontWeight={700} sx={{ mb: 1 }}>
        Settings
      </Typography>

      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Manage your account details and security.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Profile settings */}
      <Paper
        component="form"
        onSubmit={handleProfileUpdate}
        elevation={0}
        sx={{
          p: { xs: 2, md: 3 },
          mb: 3,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 3,
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <AccountCircleRounded color="primary" />
          <Typography variant="h6" fontWeight={700}>
            Profile Information
          </Typography>
        </Stack>

        <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>
          Update your personal account information.
        </Typography>

        <Divider sx={{ my: 2.5 }} />

        <Stack spacing={2.5}>
          <TextField
            label="Full Name"
            fullWidth
            value={profile.name}
            onChange={(event) =>
              setProfile({ ...profile, name: event.target.value })
            }
          />

          <TextField
            label="Email Address"
            type="email"
            fullWidth
            value={profile.email}
            onChange={(event) =>
              setProfile({ ...profile, email: event.target.value })
            }
          />

          <Box>
            <Button type="submit" variant="contained" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save Changes"}
            </Button>
          </Box>
        </Stack>
      </Paper>

      {/* Password settings */}
      <Paper
        component="form"
        onSubmit={handlePasswordChange}
        elevation={0}
        sx={{
          p: { xs: 2, md: 3 },
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 3,
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <LockRounded color="primary" />
          <Typography variant="h6" fontWeight={700}>
            Change Password
          </Typography>
        </Stack>

        <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>
          Use your current password to set a new password.
        </Typography>

        <Divider sx={{ my: 2.5 }} />

        <Stack spacing={2.5}>
          <TextField
            label="Current Password"
            type="password"
            fullWidth
            value={passwords.currentPassword}
            onChange={(event) =>
              setPasswords({
                ...passwords,
                currentPassword: event.target.value,
              })
            }
          />

          <TextField
            label="New Password"
            type="password"
            fullWidth
            value={passwords.newPassword}
            onChange={(event) =>
              setPasswords({
                ...passwords,
                newPassword: event.target.value,
              })
            }
            helperText="At least 8 characters."
          />

          <TextField
            label="Confirm New Password"
            type="password"
            fullWidth
            value={passwords.confirmPassword}
            onChange={(event) =>
              setPasswords({
                ...passwords,
                confirmPassword: event.target.value,
              })
            }
          />

          <Box>
            <Button type="submit" variant="contained" disabled={savingPassword}>
              {savingPassword ? "Updating..." : "Change Password"}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Snackbar
        open={notification.open}
        autoHideDuration={4000}
        onClose={() => setNotification({ ...notification, open: false })}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={notification.severity}
          variant="filled"
          onClose={() => setNotification({ ...notification, open: false })}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Settings;
