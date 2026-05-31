'use client';

import { useState, useMemo } from 'react';
import {
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  ListItemIcon,
  Checkbox,
  Box,
  Chip,
  Button,
  Typography,
} from '@mui/material';
import { Search as SearchIcon } from '@mui/icons-material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import type { DevicePosition } from '@/lib/hooks/useLocations';

export interface DeviceAssignmentDialogProps {
  open: boolean;
  onClose: () => void;
  devices: DevicePosition[];
  selectedIds: number[];
  onConfirm: (ids: number[]) => void;
}

export function DeviceAssignmentDialog({
  open,
  onClose,
  devices,
  selectedIds,
  onConfirm,
}: DeviceAssignmentDialogProps) {
  const [search, setSearch] = useState('');
  const [localSelected, setLocalSelected] = useState<Set<number>>(new Set(selectedIds));

  const filtered = useMemo(
    () => devices.filter(d =>
      d.deviceName.toLowerCase().includes(search.toLowerCase())
    ),
    [devices, search],
  );

  const toggleDevice = (traccarDeviceId: number) => {
    setLocalSelected(prev => {
      const next = new Set(prev);
      if (next.has(traccarDeviceId)) {
        next.delete(traccarDeviceId);
      } else {
        next.add(traccarDeviceId);
      }
      return next;
    });
  };

  const handleClose = () => {
    setSearch('');
    onClose();
  };

  const handleConfirm = () => {
    onConfirm(Array.from(localSelected));
    setSearch('');
    onClose();
  };

  return (
    <ResponsiveDialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Select Devices</DialogTitle>
      <DialogContent sx={{ pt: '16px !important', minHeight: 300 }}>
        <TextField
          placeholder="Search devices..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          size="small"
          fullWidth
          autoFocus
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ mb: 1 }}
        />
        {filtered.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
            {search ? 'No devices match your search' : 'No devices available'}
          </Typography>
        ) : (
          <List dense sx={{ maxHeight: 400, overflow: 'auto' }}>
            {filtered.map((device) => (
              <ListItemButton
                key={device.traccarDeviceId}
                dense
                onClick={() => toggleDevice(device.traccarDeviceId)}
                selected={localSelected.has(device.traccarDeviceId)}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <Checkbox
                    edge="start"
                    checked={localSelected.has(device.traccarDeviceId)}
                    tabIndex={-1}
                    disableRipple
                    size="small"
                  />
                </ListItemIcon>
                <Box sx={{
                  width: 8, height: 8, borderRadius: '50%', mr: 1.5, flexShrink: 0,
                  bgcolor: device.status === 'online' ? 'success.main' : 'error.main',
                }} />
                <ListItemText
                  primary={device.deviceName}
                  primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
                />
                <Chip
                  label={device.status}
                  size="small"
                  color={device.status === 'online' ? 'success' : 'error'}
                  sx={{ height: 20, fontSize: '0.65rem' }}
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'space-between', px: 2 }}>
        <Typography variant="caption" color="text.secondary">
          {localSelected.size} of {devices.length} selected
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={handleClose}>Cancel</Button>
          <Button variant="contained" onClick={handleConfirm}>
            Confirm ({localSelected.size})
          </Button>
        </Box>
      </DialogActions>
    </ResponsiveDialog>
  );
}
