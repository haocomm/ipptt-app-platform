'use client';

import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Tooltip,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Chip,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import {
  Visibility as ViewIcon,
  Restore as RollbackIcon,
} from '@mui/icons-material';

interface ConfigVersion {
  _id: string;
  version: number;
  configXml: string;
  templateId?: { _id: string; name: string } | null;
  createdBy?: { _id: string; name: string; email: string } | null;
  createdAt: string;
}

interface ConfigHistoryProps {
  history: ConfigVersion[];
  onRollback: (version: number) => void;
  loading?: boolean;
}

export function ConfigHistory({ history, onRollback, loading }: ConfigHistoryProps) {
  const [viewXml, setViewXml] = useState<ConfigVersion | null>(null);
  const [confirmRollback, setConfirmRollback] = useState<number | null>(null);

  const latestVersion = history.length > 0 ? history[0].version : 0;

  return (
    <>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Version</TableCell>
              <TableCell>Template</TableCell>
              <TableCell>Created By</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {history.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    No config versions found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              history.map((cfg) => (
                <TableRow key={cfg._id}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      v{cfg.version}
                      {cfg.version === latestVersion && (
                        <Chip label="Current" size="small" color="success" sx={{ height: 20, fontSize: '0.65rem' }} />
                      )}
                    </Box>
                  </TableCell>
                  <TableCell>{cfg.templateId?.name || '—'}</TableCell>
                  <TableCell>{cfg.createdBy?.name || cfg.createdBy?.email || '—'}</TableCell>
                  <TableCell>{new Date(cfg.createdAt).toLocaleString()}</TableCell>
                  <TableCell align="right">
                    <Tooltip title="View XML">
                      <IconButton size="small" onClick={() => setViewXml(cfg)}>
                        <ViewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {cfg.version !== latestVersion && (
                      <Tooltip title="Rollback to this version">
                        <IconButton
                          size="small"
                          color="warning"
                          onClick={() => setConfirmRollback(cfg.version)}
                          disabled={loading}
                        >
                          <RollbackIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* View XML Dialog */}
      <ResponsiveDialog open={!!viewXml} onClose={() => setViewXml(null)} maxWidth="md" fullWidth>
        <DialogTitle>Config v{viewXml?.version}</DialogTitle>
        <DialogContent>
          <Box
            component="pre"
            sx={{
              bgcolor: 'background.default',
              p: 2,
              borderRadius: 1,
              overflow: 'auto',
              fontSize: '0.8rem',
              maxHeight: 400,
            }}
          >
            {viewXml?.configXml}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewXml(null)}>Close</Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Rollback Confirmation */}
      <ResponsiveDialog open={confirmRollback !== null} onClose={() => setConfirmRollback(null)}>
        <DialogTitle>Confirm Rollback</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to rollback to version {confirmRollback}? This will create a new version with the
            selected config.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmRollback(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={() => {
              if (confirmRollback !== null) {
                onRollback(confirmRollback);
                setConfirmRollback(null);
              }
            }}
            disabled={loading}
          >
            Rollback
          </Button>
        </DialogActions>
      </ResponsiveDialog>
    </>
  );
}
