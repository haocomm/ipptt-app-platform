import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../../middleware/roles';
import { validate } from '../../middleware/validate';
import { userIdParamSchema, kickUserSchema } from '../../validators/users';
import { mumbleService } from '../../services/MumbleService';
import { eventLogService } from '../../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// POST /api/mumble/users/:id/kick
router.post(
  '/:id/kick',
  authenticate,
  requireRole('admin'),
  validate(userIdParamSchema, 'params'),
  validate(kickUserSchema),
  async (req: Request, res: Response) => {
    try {
      const sessionId = Number(req.params.id);
      const reason = req.body.reason ?? '';
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;

      await mumbleService.kickUser(sessionId, reason, serverId);

      await eventLogService.logEvent({
        eventType: 'user.kicked',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'session',
        targetId: String(sessionId),
        details: { reason, serverId },
      });

      res.json({ success: true, data: { message: 'User kicked' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to kick user', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// POST /api/mumble/users/:id/mute
router.post(
  '/:id/mute',
  authenticate,
  requireRole('admin'),
  validate(userIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const sessionId = Number(req.params.id);
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;

      await mumbleService.muteUser(sessionId, serverId);

      await eventLogService.logEvent({
        eventType: 'user.muted',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'session',
        targetId: String(sessionId),
        details: { serverId },
      });

      res.json({ success: true, data: { message: 'User muted' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to mute user', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// POST /api/mumble/users/:id/unmute
router.post(
  '/:id/unmute',
  authenticate,
  requireRole('admin'),
  validate(userIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const sessionId = Number(req.params.id);
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;

      await mumbleService.unmuteUser(sessionId, serverId);

      await eventLogService.logEvent({
        eventType: 'user.unmuted',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'session',
        targetId: String(sessionId),
        details: { serverId },
      });

      res.json({ success: true, data: { message: 'User unmuted' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to unmute user', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

export default router;
