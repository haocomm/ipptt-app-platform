'use client';

import { useState, Suspense } from 'react';
import { Box } from '@mui/material';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { Sidebar, DRAWER_WIDTH } from './Sidebar';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { AuthGuard } from './AuthGuard';
import { ReconnectionBanner } from './ReconnectionBanner';
import { SyncToastProvider } from './SyncToastProvider';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  layoutVariant?: 'default' | 'fullscreen';
}

export function DashboardLayout({ children, title, layoutVariant = 'default' }: DashboardLayoutProps) {
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);

  const handleToggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  return (
    <AuthGuard>
      <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
        <Suspense fallback={null}>
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        </Suspense>
        <Header
          sidebarOpen={sidebarOpen}
          onToggleSidebar={handleToggleSidebar}
          title={title}
          transparent={isMobile && layoutVariant === 'fullscreen'}
        />
        <SyncToastProvider>
          <Box
            component="main"
            sx={[
              {
                flexGrow: 1,
                width: { md: sidebarOpen ? `calc(100% - ${DRAWER_WIDTH}px)` : '100%' },
                ml: { md: sidebarOpen ? `${DRAWER_WIDTH}px` : 0 },
                transition: (theme) => theme.transitions.create(['margin', 'width'], {
                  easing: theme.transitions.easing.sharp,
                  duration: theme.transitions.duration.leavingScreen,
                }),
              },
              isMobile && layoutVariant === 'fullscreen'
                ? { height: '100dvh', p: 0, pt: 0, pb: 0, width: '100%', overflow: 'hidden' }
                : { p: 3, pt: 11, pb: { xs: 'calc(80px + env(safe-area-inset-bottom, 0px))', md: 3 } },
            ]}
          >
            <ReconnectionBanner />
            {children}
          </Box>
        </SyncToastProvider>
        {!(isMobile && layoutVariant === 'fullscreen') && (
          <Suspense fallback={null}>
            <BottomNav />
          </Suspense>
        )}
      </Box>
    </AuthGuard>
  );
}
