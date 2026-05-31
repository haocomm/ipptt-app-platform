'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  TablePagination,
  Alert,
} from '@mui/material';
import { Download as DownloadIcon } from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LogViewer } from '@/components/logs/LogViewer';
import { LogFilters, LogFilterValues } from '@/components/logs/LogFilters';
import api from '@/lib/api';

interface LogEntry {
  _id: string;
  eventType: string;
  actorId?: string;
  actorType?: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

export default function LogsPage() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<LogFilterValues>({});
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(50);
  const [total, setTotal] = useState(0);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = {
        page: page + 1,
        limit,
        ...filters,
      };
      const { data } = await api.get('/logs', { params });
      if (data.success) {
        setLogs(data.data);
        setTotal(data.pagination.total);
      }
    } catch {
      setError('Failed to fetch logs');
    } finally {
      setLoading(false);
    }
  }, [page, limit, filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleApplyFilters = (newFilters: LogFilterValues) => {
    setFilters(newFilters);
    setPage(0);
  };

  const handleNewLog = (newLog: LogEntry) => {
    // Only prepend if on first page with no filters
    if (page === 0 && Object.keys(filters).length === 0) {
      setLogs((prev) => [newLog, ...prev.slice(0, limit - 1)]);
      setTotal((prev) => prev + 1);
    }
  };

  const handleExport = () => {
    const params = new URLSearchParams();
    if (filters.eventType) params.set('eventType', filters.eventType);
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    if (filters.search) params.set('search', filters.search);

    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : '';
    const url = `/api/logs/export?${params.toString()}`;

    // Create a hidden link to trigger download with auth
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'event-logs.csv');

    // Use fetch with auth header for download
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.blob())
      .then((blob) => {
        const blobUrl = window.URL.createObjectURL(blob);
        link.href = blobUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(blobUrl);
      })
      .catch(() => setError('Failed to export logs'));
  };

  return (
    <DashboardLayout title="Event Logging">
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">Event Logs</Typography>
        <Button
          variant="outlined"
          size="small"
          startIcon={<DownloadIcon />}
          onClick={handleExport}
        >
          Export CSV
        </Button>
      </Box>

      <LogFilters onApply={handleApplyFilters} />

      <LogViewer logs={logs} onNewLog={handleNewLog} />

      <TablePagination
        component="div"
        count={total}
        page={page}
        onPageChange={(_, p) => setPage(p)}
        rowsPerPage={limit}
        onRowsPerPageChange={(e) => { setLimit(parseInt(e.target.value, 10)); setPage(0); }}
        rowsPerPageOptions={[25, 50, 100]}
        sx={{ mt: 1 }}
      />
    </DashboardLayout>
  );
}
