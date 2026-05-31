import type { Metadata, Viewport } from 'next';
import { ThemeRegistry } from '@/theme/ThemeRegistry';
import { AuthProvider } from '@/lib/auth';
import { ServiceWorkerUpdater } from '@/components/pwa/ServiceWorkerUpdater';
import { PushPermissionBanner } from '@/components/pwa/PushPermissionBanner';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'IPPTT Dashboard',
  description: 'Web Management Dashboard for Mumble, Traccar, and Talkkonnect',
  icons: { icon: '/favicon.svg' },
  themeColor: '#0A1929',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <ThemeRegistry>
          <AuthProvider>{children}</AuthProvider>
        </ThemeRegistry>
        <ServiceWorkerUpdater />
        <PushPermissionBanner />
        <InstallPrompt />
      </body>
    </html>
  );
}
