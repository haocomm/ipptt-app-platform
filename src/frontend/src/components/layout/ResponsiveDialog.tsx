'use client';

import { Dialog, DialogProps } from '@mui/material';
import { useIsMobile } from '@/lib/hooks/useIsMobile';

interface ResponsiveDialogProps extends DialogProps {
  /** Override fullScreen behavior. If not set, auto-detects from viewport. */
  forceFullScreen?: boolean;
}

export function ResponsiveDialog({ children, forceFullScreen, ...props }: ResponsiveDialogProps) {
  const isMobile = useIsMobile();
  return (
    <Dialog fullScreen={forceFullScreen ?? isMobile} {...props}>
      {children}
    </Dialog>
  );
}
