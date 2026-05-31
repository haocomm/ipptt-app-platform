'use client';

import React from 'react';
import { Card, CardContent, CardActions, Box, Typography, SxProps, Theme } from '@mui/material';

interface MobileCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  statusChip?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: () => void;
  sx?: SxProps<Theme>;
}

export function MobileCard({ title, subtitle, statusChip, actions, children, onClick, sx }: MobileCardProps) {
  return (
    <Card
      variant="outlined"
      onClick={onClick}
      sx={{
        mb: 1.5,
        cursor: onClick ? 'pointer' : 'default',
        ...sx,
      }}
    >
      <CardContent sx={{ pb: 1, '&:last-child': { pb: 1 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {typeof title === 'string' ? (
              <Typography variant="subtitle2" fontWeight={600} noWrap>
                {title}
              </Typography>
            ) : (
              title
            )}
            {subtitle && (
              <Typography variant="caption" color="text.secondary" noWrap component="div">
                {subtitle}
              </Typography>
            )}
          </Box>
          {statusChip}
        </Box>
        {children}
      </CardContent>
      {actions && (
        <CardActions sx={{ px: 2, pt: 0, pb: 1.5, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {actions}
        </CardActions>
      )}
    </Card>
  );
}
