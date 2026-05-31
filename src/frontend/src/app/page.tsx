'use client';

import { useEffect, useState, useCallback } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid2';
import {
  People as PeopleIcon,
  Timer as TimerIcon,
  Dns as ServerIcon,
  PersonAdd as RegisteredIcon,
  Devices as DevicesIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatusCard } from '@/components/dashboard/StatusCard';
import { UptimeChart } from '@/components/dashboard/UptimeChart';
import { RecentEvents } from '@/components/dashboard/RecentEvents';
import api from '@/lib/api';

interface ServerStatus {
  usersOnline: number;
  uptime: number;
  serversOnline: number;
  registeredUsers: number;
  totalDevices: number;
}

interface UptimeDataPoint {
  time: string;
  connections: number;
  uptime: number;
}

const REFRESH_INTERVAL = 10_000;

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  if (days > 0) return `${days}d ${hours}h`;
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${minutes}m`;
}

export default function DashboardPage() {
  const [status, setStatus] = useState<ServerStatus>({
    usersOnline: 0,
    uptime: 0,
    serversOnline: 0,
    registeredUsers: 0,
    totalDevices: 0,
  });
  const [chartData, setChartData] = useState<UptimeDataPoint[]>([]);

  const fetchStatus = useCallback(async () => {
    try {
      const { data } = await api.get('/mumble/server/status');
      if (data.success) {
        setStatus(data.data);

        setChartData((prev) => {
          const point: UptimeDataPoint = {
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            connections: data.data.usersOnline,
            uptime: Math.min(100, (data.data.uptime / 864) * 100),
          };
          return [...prev.slice(-23), point];
        });
      }
    } catch {
      // API not available yet — show zeros
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return (
    <DashboardLayout title="Dashboard">
      <Box sx={{ mb: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
            <StatusCard
              icon={<PeopleIcon />}
              title="Users Online"
              value={status.usersOnline}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
            <StatusCard
              icon={<TimerIcon />}
              title="Server Uptime"
              value={formatUptime(status.uptime)}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
            <StatusCard
              icon={<ServerIcon />}
              title="Servers Online"
              value={status.serversOnline}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
            <StatusCard
              icon={<RegisteredIcon />}
              title="Registered Users"
              value={status.registeredUsers}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>
            <StatusCard
              icon={<DevicesIcon />}
              title="Total Devices"
              value={status.totalDevices}
            />
          </Grid>
        </Grid>
      </Box>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <UptimeChart data={chartData} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <RecentEvents />
        </Grid>
      </Grid>
    </DashboardLayout>
  );
}
