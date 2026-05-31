import { Router, Request, Response } from 'express';
import axios from 'axios';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { GeofenceAlert } from '../models/GeofenceAlert';
import { GeofenceDeviceLink } from '../models/GeofenceDeviceLink';
import { config } from '../config';
import { traccarService } from '../services/TraccarService';
import { logger } from '../utils/logger';

const router: ReturnType<typeof Router> = Router();

// Traccar API client
function traccarClient() {
  return axios.create({
    baseURL: config.traccar.apiUrl,
    timeout: 10_000,
    headers: { 'Content-Type': 'application/json' },
    ...(!config.traccar.apiToken && config.traccar.email
      ? { auth: { username: config.traccar.email, password: config.traccar.password } }
      : config.traccar.apiToken
        ? { headers: { Authorization: `Bearer ${config.traccar.apiToken}`, 'Content-Type': 'application/json' } }
        : {}),
  });
}

// ========================
// Geofences (Traccar proxy)
// ========================

// GET /api/geofences — list all geofences
router.get('/', authenticate, async (_req: Request, res: Response) => {
  try {
    const { data } = await traccarClient().get('/geofences');
    res.json({ success: true, data });
  } catch (error) {
    logger.error('Failed to fetch geofences', { error: (error as Error).message });
    res.status(502).json({ success: false, error: { message: 'Failed to fetch geofences from Traccar', code: 'TRACCAR_ERROR' } });
  }
});

// POST /api/geofences — create geofence
router.post('/', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const { name, area, description, deviceIds } = req.body;
    if (!name || !area) {
      res.status(400).json({ success: false, error: { message: 'name and area are required', code: 'VALIDATION_ERROR' } });
      return;
    }
    const { data: geofence } = await traccarClient().post('/geofences', { name, area, description: description || '' });
    logger.info(`Geofence created: ${name} (id: ${geofence.id})`);

    // Link to explicitly specified devices only
    if (deviceIds && Array.isArray(deviceIds) && deviceIds.length > 0) {
      try {
        await traccarService.linkGeofenceToDevices(geofence.id, deviceIds);
      } catch (linkError) {
        logger.warn('Failed to link geofence to specified devices', { error: (linkError as Error).message });
      }
    } else {
      logger.info(`Geofence ${geofence.id} created with no device assignments`);
    }

    res.status(201).json({ success: true, data: geofence });
  } catch (error) {
    logger.error('Failed to create geofence', { error: (error as Error).message });
    res.status(502).json({ success: false, error: { message: 'Failed to create geofence', code: 'TRACCAR_ERROR' } });
  }
});

// GET /api/geofences/device-counts — device assignment counts per geofence (from MongoDB; Traccar v6 dropped GET /permissions)
router.get('/device-counts', authenticate, async (_req: Request, res: Response) => {
  try {
    const links = await GeofenceDeviceLink.find();
    const counts: Record<number, number> = {};
    for (const link of links) {
      counts[link.geofenceId] = (counts[link.geofenceId] || 0) + 1;
    }
    res.json({ success: true, data: counts });
  } catch (error) {
    logger.error('Failed to fetch device counts', { error: (error as Error).message });
    res.status(502).json({ success: false, error: { message: 'Failed to fetch device counts', code: 'TRACCAR_ERROR' } });
  }
});

// GET /api/geofences/:id/devices — list all Traccar devices with linked status for this geofence
router.get('/:id/devices', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const [{ data: traccarDevices }, permissions] = await Promise.all([
      traccarClient().get('/devices'),
      traccarService.getPermissionsByGeofence(id),
    ]);
    const linkedDeviceIds = new Set(permissions.map(p => p.deviceId));
    const devices = (traccarDevices ?? []).map((device: any) => ({
      id: device.id,
      name: device.name,
      uniqueId: device.uniqueId,
      status: device.status,
      isLinked: linkedDeviceIds.has(device.id),
    }));
    res.json({ success: true, data: devices });
  } catch (error) {
    logger.error('Failed to list devices for geofence', { error: (error as Error).message });
    res.status(502).json({ success: false, error: { message: 'Failed to fetch devices from Traccar', code: 'TRACCAR_ERROR' } });
  }
});

// PUT /api/geofences/:id/assign — reconcile per-device assignments
// NOTE: This MUST be registered before PUT /:id to prevent Express wildcard matching
router.put('/:id/assign', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { deviceIds } = req.body;
    if (!Array.isArray(deviceIds)) {
      res.status(400).json({ success: false, error: { message: 'deviceIds must be an array', code: 'VALIDATION_ERROR' } });
      return;
    }
    await traccarService.reconcileGeofenceAssignments(id, deviceIds);
    logger.info(`Geofence ${id}: assignments reconciled (${deviceIds.length} devices)`);
    res.json({ success: true, data: { message: 'Assignments reconciled', deviceCount: deviceIds.length } });
  } catch (error) {
    logger.error('Failed to reconcile geofence assignments', { error: (error as Error).message });
    res.status(502).json({ success: false, error: { message: 'Failed to reconcile assignments', code: 'TRACCAR_ERROR' } });
  }
});

// PUT /api/geofences/:id — update geofence
router.put('/:id', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { name, area, description } = req.body;

    // Traccar PUT requires full object
    const { data: existing } = await traccarClient().get(`/geofences/${id}`);
    const updated = {
      ...existing,
      ...(name && { name }),
      ...(area && { area }),
      ...(description !== undefined && { description }),
    };

    const { data } = await traccarClient().put(`/geofences/${id}`, updated);
    logger.info(`Geofence updated: ${id}`);
    res.json({ success: true, data });
  } catch (error: any) {
    if (error.response?.status === 404) {
      res.status(404).json({ success: false, error: { message: 'Geofence not found', code: 'NOT_FOUND' } });
      return;
    }
    logger.error('Failed to update geofence', { error: (error as Error).message });
    res.status(502).json({ success: false, error: { message: 'Failed to update geofence', code: 'TRACCAR_ERROR' } });
  }
});

// DELETE /api/geofences/:id — delete geofence
router.delete('/:id', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    await traccarClient().delete(`/geofences/${id}`);
    logger.info(`Geofence deleted: ${id}`);
    res.json({ success: true, data: { message: 'Geofence deleted' } });
  } catch (error: any) {
    if (error.response?.status === 404) {
      res.status(404).json({ success: false, error: { message: 'Geofence not found', code: 'NOT_FOUND' } });
      return;
    }
    logger.error('Failed to delete geofence', { error: (error as Error).message });
    res.status(502).json({ success: false, error: { message: 'Failed to delete geofence', code: 'TRACCAR_ERROR' } });
  }
});

// ========================
// Alerts (from MongoDB)
// ========================

// GET /api/geofences/alerts — list geofence alerts
router.get('/alerts', authenticate, async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const skip = (page - 1) * limit;

  const filter: any = {};

  // Optional `since` parameter: filter alerts after this timestamp
  const since = req.query.since as string | undefined;
  if (since) {
    const sinceDate = new Date(since);
    if (isNaN(sinceDate.getTime())) {
      res.status(400).json({
        success: false,
        error: { message: 'since must be a valid ISO date string', code: 'VALIDATION_ERROR' },
      });
      return;
    }
    filter.eventTime = { $gt: sinceDate };
  }

  if (req.query.type) filter.type = req.query.type;
  if (req.query.deviceName) filter.deviceName = { $regex: req.query.deviceName, $options: 'i' };

  const [alerts, total] = await Promise.all([
    GeofenceAlert.find(filter).sort({ eventTime: -1 }).skip(skip).limit(limit).lean(),
    GeofenceAlert.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: alerts,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export default router;
