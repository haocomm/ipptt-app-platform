'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Paper,
  IconButton,
  Chip,
  Typography,
  Tooltip,
  TextField,
  Box,
  InputAdornment,
} from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { useState } from 'react';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { ChannelCard } from './ChannelCard';

interface MumbleChannel {
  id: number;
  name: string;
  description: string;
  parentId: number;
  position: number;
  userCount: number;
}

interface ChannelTableProps {
  channels: MumbleChannel[];
  onEdit: (channel: MumbleChannel) => void;
  onDelete: (channel: MumbleChannel) => void;
}

export function ChannelTable({ channels, onEdit, onDelete }: ChannelTableProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const isMobile = useIsMobile();

  const filtered = channels.filter(
    (ch) =>
      ch.name.toLowerCase().includes(search.toLowerCase()) ||
      ch.description.toLowerCase().includes(search.toLowerCase()),
  );

  const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  if (isMobile) {
    return (
      <>
        <Box sx={{ mb: 2 }}>
          <TextField
            placeholder="Search by name or description..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            size="small"
            sx={{ width: '100%' }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {paginated.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                {search ? 'No channels match your search' : 'No channels found'}
              </Typography>
            </Box>
          ) : (
            paginated.map((ch) => (
              <ChannelCard key={ch.id} channel={ch} onEdit={onEdit} onDelete={onDelete} />
            ))
          )}
        </Box>
        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25]}
          slotProps={{
            select: { sx: { display: 'none' } },
          }}
        />
      </>
    );
  }

  return (
    <>
      <Box sx={{ mb: 2 }}>
        <TextField
          placeholder="Search by name or description..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          size="small"
          sx={{ width: { xs: '100%', sm: 300 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>
      <TableContainer component={Paper} sx={{ bgcolor: 'background.paper' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Users Online</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                    {search ? 'No channels match your search' : 'No channels found'}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((ch) => (
                <TableRow key={ch.id} hover>
                  <TableCell>
                    <Chip label={`#${ch.id}`} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell>{ch.name}</TableCell>
                  <TableCell>{ch.description || '—'}</TableCell>
                  <TableCell>
                    <Chip
                      label={ch.userCount}
                      size="small"
                      color={ch.userCount > 0 ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => onEdit(ch)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={() => onDelete(ch)} color="error">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25]}
          slotProps={{
            select: { sx: { display: isMobile ? 'none' : 'block' } },
          }}
        />
      </TableContainer>
    </>
  );
}
