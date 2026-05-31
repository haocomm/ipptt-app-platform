'use client';

import {
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControlLabel,
  Switch,
  Typography,
  Box,
  CircularProgress,
  Alert,
  Divider,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import { useNotificationPreferences } from '@/lib/hooks/useNotificationPreferences';

interface NotificationPreferencesDialogProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPreferencesDialog({ open, onClose }: NotificationPreferencesDialogProps) {
  const { preferences, loading, saving, error, updatePreference } = useNotificationPreferences();

  const isPermissionDenied =
    typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'denied';
  const masterDisabled = preferences.masterDisabled;

  return (
    <ResponsiveDialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Notification Preferences</DialogTitle>
      <DialogContent>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {error && (
              <Alert severity="error" sx={{ mb: 1 }}>
                {error}
              </Alert>
            )}

            {isPermissionDenied && (
              <Alert severity="warning" sx={{ mb: 1 }}>
                Notifications are blocked in your browser settings.{' '}
                <Button
                  size="small"
                  color="inherit"
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                  onClick={() =>
                    window.open('https://support.google.com/chrome/answer/3220216', '_blank')
                  }
                >
                  Learn how to enable
                </Button>
              </Alert>
            )}

            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Choose which events send you push notifications. Toggle off to silence specific alerts.
            </Typography>

            <Divider />

            <FormControlLabel
              control={
                <Switch
                  checked={preferences.masterDisabled}
                  onChange={(e) => updatePreference('masterDisabled', e.target.checked)}
                  disabled={isPermissionDenied || saving}
                />
              }
              label={<Typography variant="body1" fontWeight={600}>Pause All Notifications</Typography>}
            />

            <Divider />

            <FormControlLabel
              control={
                <Switch
                  checked={preferences.geofenceAlert}
                  onChange={(e) => updatePreference('geofenceAlert', e.target.checked)}
                  disabled={isPermissionDenied || masterDisabled || saving}
                />
              }
              label="Geofence Alerts"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={preferences.deviceOffline}
                  onChange={(e) => updatePreference('deviceOffline', e.target.checked)}
                  disabled={isPermissionDenied || masterDisabled || saving}
                />
              }
              label="Device Offline Alerts"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={preferences.securityAlert}
                  onChange={(e) => updatePreference('securityAlert', e.target.checked)}
                  disabled={isPermissionDenied || masterDisabled || saving}
                />
              }
              label="Security Alerts"
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Done</Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}
