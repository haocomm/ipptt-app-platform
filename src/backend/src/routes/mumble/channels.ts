import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../../middleware/roles';
import { validate } from '../../middleware/validate';
import { createChannelSchema, updateChannelSchema, channelIdParamSchema } from '../../validators/channels';
import { mumbleService } from '../../services/MumbleService';
import { eventLogService } from '../../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// GET /api/mumble/channels?serverId=1
router.get('/', authenticate, async (req: Request, res: Response) => {
  const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
  const channels = await mumbleService.getChannels(serverId);
  res.json({ success: true, data: channels });
});

// GET /api/mumble/channels/tree?serverId=1 — full channel tree with online users
router.get('/tree', authenticate, async (req: Request, res: Response) => {
  try {
    const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
    const tree = await mumbleService.getServerTree(serverId);
    res.json({ success: true, data: tree });
  } catch (err: any) {
    res.status(503).json({
      success: false,
      error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
    });
  }
});

// GET /api/mumble/channels/:id
router.get('/:id', authenticate, validate(channelIdParamSchema, 'params'), async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const channel = await mumbleService.getChannel(id);
  if (!channel) {
    res.status(404).json({ success: false, error: { message: 'Channel not found', code: 'NOT_FOUND' } });
    return;
  }
  res.json({ success: true, data: channel });
});

// POST /api/mumble/channels
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createChannelSchema),
  async (req: Request, res: Response) => {
    try {
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
      const channel = await mumbleService.createChannel(req.body, serverId);

      await eventLogService.logEvent({
        eventType: 'channel.created',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'channel',
        targetId: String(channel.id),
        details: { name: channel.name, serverId },
      });

      res.status(201).json({ success: true, data: channel });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// PUT /api/mumble/channels/:id
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(channelIdParamSchema, 'params'),
  validate(updateChannelSchema),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
      const channel = await mumbleService.updateChannel(id, req.body, serverId);

      await eventLogService.logEvent({
        eventType: 'channel.updated',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'channel',
        targetId: String(id),
        details: { ...req.body, serverId },
      });

      res.json({ success: true, data: channel });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// DELETE /api/mumble/channels/:id
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(channelIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
      await mumbleService.deleteChannel(id, serverId);

      await eventLogService.logEvent({
        eventType: 'channel.deleted',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'channel',
        targetId: String(id),
        details: { serverId },
      });

      res.json({ success: true, data: { message: 'Channel deleted' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

export default router;
