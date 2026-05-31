'use client';

import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Box,
  Avatar,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Person as PersonIcon,
  Logout as LogoutIcon,
  Settings as SettingsIcon,
} from '@mui/icons-material';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { DRAWER_WIDTH } from './Sidebar';
import { NotificationPreferencesDialog } from '@/components/notifications/NotificationPreferencesDialog';
import { SyncStatusBadge } from './SyncStatusBadge';

interface HeaderProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  title?: string;
  transparent?: boolean;
}

export function Header({ sidebarOpen, onToggleSidebar, title = 'Dashboard', transparent = false }: HeaderProps) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);

  // Auto-open preferences dialog after push subscription via CustomEvent (NP-05)
  useEffect(() => {
    const handler = () => setPrefsOpen(true);
    window.addEventListener('prefs-auto-open', handler);
    return () => window.removeEventListener('prefs-auto-open', handler);
  }, []);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleProfile = () => {
    handleMenuClose();
    router.push('/settings');
  };

  const handleLogout = () => {
    handleMenuClose();
    logout();
  };

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        width: { md: sidebarOpen ? `calc(100% - ${DRAWER_WIDTH}px)` : '100%' },
        ml: { md: sidebarOpen ? `${DRAWER_WIDTH}px` : 0 },
        transition: (theme) =>
          theme.transitions.create(['margin', 'width'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
        ...(transparent
          ? {
              bgcolor: 'transparent',
              backdropFilter: 'blur(8px)',
              boxShadow: 'none',
            }
          : {}),
      }}
    >
      <Toolbar>
        <IconButton
          color="inherit"
          edge="start"
          onClick={onToggleSidebar}
          sx={{ mr: 2 }}
        >
          <MenuIcon />
        </IconButton>

        <Typography variant="h6" noWrap sx={{ flexGrow: 1, fontWeight: 600 }}>
          {title}
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SyncStatusBadge />
          <IconButton color="inherit" size="large" onClick={() => setPrefsOpen(true)}>
            <SettingsIcon />
          </IconButton>

          <IconButton onClick={handleMenuOpen} size="small">
            <Avatar
              src={user?.avatarUrl}
              sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}
            >
              {user?.name?.charAt(0)?.toUpperCase()}
            </Avatar>
          </IconButton>
        </Box>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        >
          <MenuItem onClick={handleProfile}>
            <ListItemIcon><PersonIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Profile</ListItemText>
          </MenuItem>
          <MenuItem onClick={handleLogout}>
            <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Logout</ListItemText>
          </MenuItem>
        </Menu>

        <NotificationPreferencesDialog open={prefsOpen} onClose={() => setPrefsOpen(false)} />
      </Toolbar>
    </AppBar>
  );
}
