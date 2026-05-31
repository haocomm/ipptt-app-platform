import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../../middleware/roles';
import { validate } from '../../middleware/validate';
import { createServerSchema, serverIdParamSchema, updateServerConfSchema } from '../../validators/servers';
import { mumbleService } from '../../services/MumbleService';
import { eventLogService } from '../../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// GET /api/mumble/servers — list all virtual servers
router.get('/', authenticate, async (_req: Request, res: Response) => {
  try {
    const servers = await mumbleService.listServers();
    res.json({ success: true, data: servers });
  } catch (err: any) {
    res.status(503).json({
      success: false,
      error: { message: err.message || 'Mumble service unavailable', code: 'MUMBLE_UNAVAILABLE' },
    });
  }
});

// POST /api/mumble/servers — create a new virtual server
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createServerSchema),
  async (req: Request, res: Response) => {
    try {
      const server = await mumbleService.createServer(req.body);

      await eventLogService.logEvent({
        eventType: 'server.created',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'server',
        targetId: String(server.id),
        details: { name: server.name, port: server.port },
      });

      res.status(201).json({ success: true, data: server });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to create server', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// GET /api/mumble/servers/:serverId — get server detail + tree
router.get(
  '/:serverId',
  authenticate,
  validate(serverIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const serverId = Number(req.params.serverId);
      const tree = await mumbleService.getServerTree(serverId);
      res.json({ success: true, data: tree });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Server unavailable', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// POST /api/mumble/servers/:serverId/start
router.post(
  '/:serverId/start',
  authenticate,
  requireRole('admin'),
  validate(serverIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const serverId = Number(req.params.serverId);
      await mumbleService.startServer(serverId);

      await eventLogService.logEvent({
        eventType: 'server.started',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'server',
        targetId: String(serverId),
      });

      res.json({ success: true, data: { message: 'Server started' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to start server', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// POST /api/mumble/servers/:serverId/stop
router.post(
  '/:serverId/stop',
  authenticate,
  requireRole('admin'),
  validate(serverIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const serverId = Number(req.params.serverId);
      await mumbleService.stopServer(serverId);

      await eventLogService.logEvent({
        eventType: 'server.stopped',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'server',
        targetId: String(serverId),
      });

      res.json({ success: true, data: { message: 'Server stopped' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to stop server', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// DELETE /api/mumble/servers/:serverId
router.delete(
  '/:serverId',
  authenticate,
  requireRole('admin'),
  validate(serverIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const serverId = Number(req.params.serverId);
      await mumbleService.deleteServer(serverId);

      await eventLogService.logEvent({
        eventType: 'server.deleted',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'server',
        targetId: String(serverId),
      });

      res.json({ success: true, data: { message: 'Server deleted' } });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to delete server', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

// PUT /api/mumble/servers/:serverId/conf — update server config
router.put(
  '/:serverId/conf',
  authenticate,
  requireRole('admin'),
  validate(serverIdParamSchema, 'params'),
  validate(updateServerConfSchema),
  async (req: Request, res: Response) => {
    try {
      const serverId = Number(req.params.serverId);
      const conf = await mumbleService.setServerConfig(req.body, serverId);

      await eventLogService.logEvent({
        eventType: 'server.configured',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'server',
        targetId: String(serverId),
        details: req.body,
      });

      res.json({ success: true, data: conf });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        error: { message: err.message || 'Failed to update config', code: 'MUMBLE_UNAVAILABLE' },
      });
    }
  },
);

export default router;
