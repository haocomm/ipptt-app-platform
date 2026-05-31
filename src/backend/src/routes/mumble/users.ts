import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../../middleware/roles';
import { validate } from '../../middleware/validate';
import { createUserSchema, updateUserSchema, userIdParamSchema } from '../../validators/users';
import { mumbleService } from '../../services/MumbleService';
import { eventLogService } from '../../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// GET /api/mumble/users?serverId=1
router.get('/', authenticate, async (req: Request, res: Response) => {
  const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
  const users = await mumbleService.getRegisteredUsers(serverId);
  res.json({ success: true, data: users });
});

// GET /api/mumble/users/online — all online users across all servers
router.get('/online', authenticate, async (_req: Request, res: Response) => {
  try {
    const users = await mumbleService.getOnlineUsers();
    res.json({ success: true, data: users });
  } catch (err: any) {
    res.status(503).json({
      success: false,
      error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
    });
  }
});

// GET /api/mumble/users/:id?serverId=1
router.get('/:id', authenticate, validate(userIdParamSchema, 'params'), async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
  const user = await mumbleService.getUser(id, serverId);
  if (!user) {
    res.status(404).json({ success: false, error: { message: 'User not found', code: 'NOT_FOUND' } });
    return;
  }
  res.json({ success: true, data: user });
});

// POST /api/mumble/users
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createUserSchema),
  async (req: Request, res: Response) => {
    try {
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
      const user = await mumbleService.registerUser(req.body, serverId);

      await eventLogService.logEvent({
        eventType: 'user.registered',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'user',
        targetId: String(user.id),
        details: { name: user.name },
      });

      res.status(201).json({ success: true, data: user });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// PUT /api/mumble/users/:id
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(userIdParamSchema, 'params'),
  validate(updateUserSchema),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
      const user = await mumbleService.updateUser(id, req.body, serverId);

      await eventLogService.logEvent({
        eventType: 'user.updated',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'user',
        targetId: String(id),
        details: req.body,
      });

      res.json({ success: true, data: user });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// DELETE /api/mumble/users/:id
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(userIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
      await mumbleService.unregisterUser(id, serverId);

      await eventLogService.logEvent({
        eventType: 'user.unregistered',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'user',
        targetId: String(id),
      });

      res.json({ success: true, data: { message: 'User unregistered' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Mumble server unavailable', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

export default router;
