import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../../middleware/roles';
import { validate } from '../../middleware/validate';
import { updateServerConfigSchema } from '../../validators/mumbleServer';
import { mumbleService } from '../../services/MumbleService';
import { eventLogService } from '../../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// GET /api/mumble/server/status
router.get('/status', authenticate, async (_req: Request, res: Response) => {
  const status = await mumbleService.getServerStatus();
  res.json({ success: true, data: status });
});

// GET /api/mumble/server/config?serverId=1
router.get('/config', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
  const config = await mumbleService.getServerConfig(serverId);
  res.json({ success: true, data: config });
});

// PUT /api/mumble/server/config?serverId=1
router.put(
  '/config',
  authenticate,
  requireRole('admin'),
  validate(updateServerConfigSchema),
  async (req: Request, res: Response) => {
    const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
    const config = await mumbleService.setServerConfig(req.body, serverId);

    await eventLogService.logEvent({
      eventType: 'server.config_updated',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'server',
      details: { ...req.body, serverId: serverId ?? 1 },
    });

    res.json({ success: true, data: config });
  },
);

export default router;
