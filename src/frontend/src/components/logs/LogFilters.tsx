'use client';

import { useState, useEffect } from 'react';
import {
  Box,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
} from '@mui/material';
import { FilterList as FilterIcon, Clear as ClearIcon } from '@mui/icons-material';
import api from '@/lib/api';
import { useIsMobile } from '@/lib/hooks/useIsMobile';

export interface LogFilterValues {
  eventType?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

interface LogFiltersProps {
  onApply: (filters: LogFilterValues) => void;
}

export function LogFilters({ onApply }: LogFiltersProps) {
  const isMobile = useIsMobile();
  const [eventTypes, setEventTypes] = useState<string[]>([]);
  const [eventType, setEventType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/logs/event-types').then(({ data }) => {
      if (data.success) setEventTypes(data.data);
    }).catch(() => {});
  }, []);

  const handleApply = () => {
    const filters: LogFilterValues = {};
    if (eventType) filters.eventType = eventType;
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;
    if (search.trim()) filters.search = search.trim();
    onApply(filters);
  };

  const handleClear = () => {
    setEventType('');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    onApply({});
  };

  return (
    <Box sx={{
      display: 'flex',
      gap: 1.5,
      flexWrap: 'wrap',
      alignItems: 'flex-end',
      mb: 2,
      flexDirection: isMobile ? 'column' : 'row',
    }}>
      <FormControl size="small" sx={{ minWidth: 180, ...(isMobile && { width: '100%' }) }}>
        <InputLabel>Event Type</InputLabel>
        <Select value={eventType} onChange={(e) => setEventType(e.target.value)} label="Event Type">
          <MenuItem value="">All</MenuItem>
          {eventTypes.map((t) => (
            <MenuItem key={t} value={t}>{t}</MenuItem>
          ))}
        </Select>
      </FormControl>

      <Box sx={{ display: 'flex', gap: 1.5, ...(isMobile && { width: '100%' }) }}>
        <TextField
          label="From"
          type="date"
          size="small"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ width: 160, ...(isMobile && { flex: 1 }) }}
        />

        <TextField
          label="To"
          type="date"
          size="small"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ width: 160, ...(isMobile && { flex: 1 }) }}
        />
      </Box>

      <TextField
        label="Search"
        size="small"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search logs..."
        sx={{ minWidth: 180, ...(isMobile && { width: '100%' }) }}
        onKeyDown={(e) => { if (e.key === 'Enter') handleApply(); }}
      />

      <Button variant="contained" size="small" startIcon={<FilterIcon />} onClick={handleApply}>
        Apply
      </Button>
      <Button variant="outlined" size="small" startIcon={<ClearIcon />} onClick={handleClear}>
        Clear
      </Button>
    </Box>
  );
}
