'use client';

import { BottomNavigation, BottomNavigationAction, Paper } from '@mui/material';
import { useRouter, usePathname } from 'next/navigation';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { BOTTOM_NAV_ITEMS, isItemActive } from './navConfig';

export function BottomNav() {
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();

  if (!isMobile) return null;

  const currentIndex = BOTTOM_NAV_ITEMS.findIndex((item) =>
    isItemActive(pathname, item.path)
  );

  return (
    <Paper
      sx={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1100,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
      elevation={8}
    >
      <BottomNavigation
        value={currentIndex >= 0 ? currentIndex : false}
        onChange={(_, newValue) => {
          router.push(BOTTOM_NAV_ITEMS[newValue].path);
        }}
        showLabels
        sx={{ height: 56 }}
      >
        {BOTTOM_NAV_ITEMS.map((item) => (
          <BottomNavigationAction
            key={item.path}
            label={item.label}
            icon={item.icon}
          />
        ))}
      </BottomNavigation>
    </Paper>
  );
}
