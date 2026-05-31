'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  Avatar,
  Typography,
  Divider,
  IconButton,
  Collapse,
} from '@mui/material';
import { ChevronLeft as ChevronLeftIcon, ExpandLess, ExpandMore } from '@mui/icons-material';
import { useAuth } from '@/lib/auth';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import {
  type NavItem,
  type NavGroup,
  topItems,
  navGroups,
  isItemActive,
} from './navConfig';

const DRAWER_WIDTH = 260;

function isGroupActive(pathname: string, group: NavGroup): boolean {
  return group.items.some((item) => isItemActive(pathname, item.path));
}

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const isMobile = useIsMobile();

  // Auto-expand groups that have active items
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    navGroups.forEach((group) => {
      initial[group.label] = isGroupActive(pathname, group);
    });
    return initial;
  });

  useEffect(() => {
    const updated: Record<string, boolean> = {};
    navGroups.forEach((group) => {
      updated[group.label] = isGroupActive(pathname, group);
    });
    setExpanded(updated);
  }, [pathname]);

  const toggleGroup = (label: string) => {
    setExpanded((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const navItemButton = (item: NavItem) => {
    const isActive = isItemActive(pathname, item.path);
    return (
      <ListItem key={item.path} disablePadding sx={{ mb: 0.3 }}>
        <ListItemButton
          component={Link}
          href={item.path}
          onClick={isMobile ? onClose : undefined}
          selected={isActive}
          sx={{
            borderRadius: 2,
            py: 0.6,
            '&.Mui-selected': {
              bgcolor: 'primary.main',
              color: 'white',
              '&:hover': { bgcolor: 'primary.dark' },
              '& .MuiListItemIcon-root': { color: 'white' },
            },
          }}
        >
          <ListItemIcon sx={{ minWidth: 36, color: isActive ? 'white' : 'text.secondary' }}>
            {item.icon}
          </ListItemIcon>
          <ListItemText
            primary={item.label}
            primaryTypographyProps={{ fontSize: '0.84rem', fontWeight: isActive ? 600 : 400, textTransform: 'uppercase' }}
          />
        </ListItemButton>
      </ListItem>
    );
  };

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 1.5,
          minHeight: 64,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700, color: 'primary.main' }}>
          IPPTT
        </Typography>
        {isMobile && (
          <IconButton onClick={onClose} size="small">
            <ChevronLeftIcon />
          </IconButton>
        )}
      </Box>

      <Divider />

      <List sx={{ flex: 1, px: 1, py: 1, overflow: 'auto' }}>
        {/* Top-level items (Dashboard) */}
        {topItems.map(navItemButton)}

        {/* Collapsible groups */}
        {navGroups.map((group) => {
          const groupActive = isGroupActive(pathname, group);
          const isOpen = expanded[group.label] ?? false;

          return (
            <Box key={group.label} sx={{ mt: 0.5 }}>
              <ListItemButton
                onClick={() => toggleGroup(group.label)}
                sx={{
                  borderRadius: 2,
                  py: 0.5,
                  px: 1.5,
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 36,
                    color: groupActive ? 'primary.main' : 'text.secondary',
                  }}
                >
                  {group.icon}
                </ListItemIcon>
                <ListItemText
                  primary={group.label}
                  primaryTypographyProps={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: groupActive ? 'primary.main' : 'text.secondary',
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                  }}
                />
                {isOpen ? (
                  <ExpandLess sx={{ fontSize: 18, color: 'text.secondary' }} />
                ) : (
                  <ExpandMore sx={{ fontSize: 18, color: 'text.secondary' }} />
                )}
              </ListItemButton>

              <Collapse in={isOpen} timeout="auto" unmountOnExit>
                <List disablePadding sx={{ pl: 1.5 }}>
                  {group.items.map(navItemButton)}
                </List>
              </Collapse>
            </Box>
          );
        })}
      </List>

      <Divider />

      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Avatar
          src={user?.avatarUrl}
          sx={{ width: 36, height: 36, bgcolor: 'primary.main' }}
        >
          {user?.name?.charAt(0)?.toUpperCase()}
        </Avatar>
        <Box sx={{ overflow: 'hidden' }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
            {user?.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ textTransform: 'capitalize' }}>
            {user?.role}
          </Typography>
        </Box>
      </Box>
    </Box>
  );

  return (
    <>
      {/* Mobile drawer */}
      <Drawer
        variant="temporary"
        open={isMobile && open}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
        }}
      >
        {drawerContent}
      </Drawer>

      {/* Desktop drawer */}
      <Drawer
        variant="persistent"
        open={open}
        sx={{
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        {drawerContent}
      </Drawer>
    </>
  );
}

export { DRAWER_WIDTH };
