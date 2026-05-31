import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { idempotencyMiddleware } from '../middleware/idempotency';
import { createDeviceSchema, updateDeviceSchema, deviceIdParamSchema } from '../validators/devices';
import { Device } from '../models/Device';
import { mqttService } from '../services/MqttService';
import { mqttCredentialService } from '../services/MqttCredentialService';
import { traccarService } from '../services/TraccarService';
import { eventLogService } from '../services/EventLogService';
import { VALID_DEVICE_COMMANDS } from '../services/constants';
import type { DeviceCommand } from '../services/constants';
import { logger } from '../utils/logger';

const router: ReturnType<typeof Router> = Router();

// GET /api/devices — list all with pagination
router.get('/', authenticate, async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const skip = (page - 1) * limit;

  const [devices, total] = await Promise.all([
    Device.find().sort({ name: 1 }).skip(skip).limit(limit).lean(),
    Device.countDocuments(),
  ]);

  res.json({
    success: true,
    data: devices,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// GET /api/devices/:id
router.get('/:id', authenticate, validate(deviceIdParamSchema, 'params'), async (req: Request, res: Response) => {
  const device = await Device.findById(req.params.id).lean();
  if (!device) {
    res.status(404).json({ success: false, error: { message: 'Device not found', code: 'NOT_FOUND' } });
    return;
  }
  res.json({ success: true, data: device });
});

// POST /api/devices — register new device (admin)
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createDeviceSchema),
  idempotencyMiddleware,
  async (req: Request, res: Response) => {
    const apiKey = uuidv4();
    const deviceData: any = { ...req.body, apiKey };

    // Auto-generate MQTT credentials
    const mqttUsername = mqttCredentialService.generateUsername(req.body.name);
    const mqttPassword = mqttCredentialService.generatePassword();
    deviceData.mqttUsername = mqttUsername;
    deviceData.mqttPassword = mqttPassword;

    try {
      await mqttCredentialService.addUser(mqttUsername, mqttPassword);
      logger.info(`MQTT credentials created for device: ${mqttUsername}`);
    } catch (error) {
      logger.warn('Failed to create MQTT credentials, continuing with DB only', { error: (error as Error).message });
    }

    // Sync to Traccar — use name as uniqueId if not provided
    const uniqueId = req.body.name;
    try {
      const traccarId = await traccarService.createDevice(req.body.name, uniqueId);
      deviceData.traccarId = traccarId;
      logger.info(`Device created in Traccar with id ${traccarId}`);
    } catch (error) {
      logger.warn('Failed to create device in Traccar, continuing with DB only', { error: (error as Error).message });
    }

    const device = await Device.create(deviceData);

    await eventLogService.logEvent({
      eventType: 'device.registered',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'device',
      targetId: device._id.toString(),
      details: { name: device.name, traccarId: device.traccarId },
    });

    res.status(201).json({ success: true, data: device.toObject() });
  },
);

// PUT /api/devices/:id — update (admin)
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(deviceIdParamSchema, 'params'),
  validate(updateDeviceSchema),
  idempotencyMiddleware,
  async (req: Request, res: Response) => {
    const device = await Device.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();

    if (!device) {
      res.status(404).json({ success: false, error: { message: 'Device not found', code: 'NOT_FOUND' } });
      return;
    }

    // Sync name change to Traccar
    if (device.traccarId && req.body.name) {
      try {
        await traccarService.updateDevice(device.traccarId, { name: req.body.name });
      } catch (error) {
        logger.warn('Failed to update device in Traccar', { error: (error as Error).message });
      }
    }

    await eventLogService.logEvent({
      eventType: 'device.updated',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'device',
      targetId: String(req.params.id),
      details: req.body,
    });

    res.json({ success: true, data: device });
  },
);

// DELETE /api/devices/:id — delete (admin)
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(deviceIdParamSchema, 'params'),
  idempotencyMiddleware,
  async (req: Request, res: Response) => {
    const device = await Device.findByIdAndDelete(req.params.id).lean();
    if (!device) {
      res.status(404).json({ success: false, error: { message: 'Device not found', code: 'NOT_FOUND' } });
      return;
    }

    // Remove MQTT credentials
    if (device.mqttUsername) {
      try {
        await mqttCredentialService.removeUser(device.mqttUsername);
        logger.info(`MQTT credentials removed for: ${device.mqttUsername}`);
      } catch (error) {
        logger.warn('Failed to remove MQTT credentials', { error: (error as Error).message });
      }
    }

    // Sync delete to Traccar
    if (device.traccarId) {
      try {
        await traccarService.deleteDevice(device.traccarId);
        logger.info(`Device deleted from Traccar (traccarId: ${device.traccarId})`);
      } catch (error) {
        logger.warn('Failed to delete device from Traccar', { error: (error as Error).message });
      }
    }

    await eventLogService.logEvent({
      eventType: 'device.deleted',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'device',
      targetId: String(req.params.id),
    });

    res.json({ success: true, data: { message: 'Device deleted' } });
  },
);

// POST /api/devices/:id/command — send command to device via MQTT (admin)
// Body: { "command": "mute" | "unmute" | "channelup" | "channeldown" | "starttransmitting" | "stoptransmitting" }
router.post(
  '/:id/command',
  authenticate,
  requireRole('admin'),
  validate(deviceIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const command = req.body.command as DeviceCommand;
      if (!command || !VALID_DEVICE_COMMANDS.includes(command)) {
        res.status(400).json({
          success: false,
          error: { message: `Invalid command. Valid: ${VALID_DEVICE_COMMANDS.join(', ')}`, code: 'INVALID_COMMAND' },
        });
        return;
      }

      const device = await Device.findById(req.params.id);
      if (!device) {
        res.status(404).json({ success: false, error: { message: 'Device not found', code: 'NOT_FOUND' } });
        return;
      }

      // Send MQTT command (best-effort)
      try {
        await mqttService.sendCommand(device._id.toString(), command);
      } catch {
        // MQTT may not be connected; still update DB state for mute/unmute
      }

      // Update mute state in DB for mute/unmute commands
      if (command === 'mute') {
        device.isMuted = true;
        await device.save();
      } else if (command === 'unmute') {
        device.isMuted = false;
        await device.save();
      }

      await eventLogService.logEvent({
        eventType: `device.command`,
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'device',
        targetId: device._id.toString(),
        details: { name: device.name, command },
      });

      res.json({ success: true, data: { message: `Command '${command}' sent`, device: device.toObject() } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { message: err.message || 'Failed to send command' } });
    }
  },
);

export default router;
