import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { validate } from '../middleware/validate';
import {
  createSipGatewaySchema,
  updateSipGatewaySchema,
  sipGatewayIdParamSchema,
} from '../validators/sipGateways';
import { SipGateway } from '../models/SipGateway';
import { dockerService } from '../services/DockerService';
import { logger } from '../utils/logger';

const router: ReturnType<typeof Router> = Router();

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .substring(0, 40);
}

// GET /api/sip-gateways — list all with live status
router.get('/', authenticate, async (_req: Request, res: Response) => {
  const gateways = await SipGateway.find().sort({ name: 1 }).lean();

  const results = await Promise.all(
    gateways.map(async (gw) => {
      const status = await dockerService.getContainerStatus(gw as any);
      return {
        ...gw,
        sip: { ...gw.sip, password: '••••••••' },
        mumble: { ...gw.mumble, password: gw.mumble.password ? '••••••••' : '' },
        containerStatus: status,
      };
    }),
  );

  res.json({ success: true, data: results });
});

// GET /api/sip-gateways/:id
router.get(
  '/:id',
  authenticate,
  validate(sipGatewayIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const gateway = await SipGateway.findById(req.params.id).lean();
    if (!gateway) {
      res.status(404).json({ success: false, error: { message: 'Gateway not found', code: 'NOT_FOUND' } });
      return;
    }

    const status = await dockerService.getContainerStatus(gateway as any);
    res.json({
      success: true,
      data: {
        ...gateway,
        sip: { ...gateway.sip, password: '••••••••' },
        mumble: { ...gateway.mumble, password: gateway.mumble.password ? '••••••••' : '' },
        containerStatus: status,
      },
    });
  },
);

// POST /api/sip-gateways — create
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createSipGatewaySchema),
  async (req: Request, res: Response) => {
    const containerName = `ipptt-mumsi-${toSlug(req.body.name)}`;

    // Check for duplicate container name
    const existing = await SipGateway.findOne({ containerName });
    if (existing) {
      res.status(409).json({
        success: false,
        error: { message: 'A gateway with a similar name already exists', code: 'DUPLICATE' },
      });
      return;
    }

    const gateway = await SipGateway.create({ ...req.body, containerName });
    logger.info(`SIP Gateway created: ${gateway.name}`);

    res.status(201).json({ success: true, data: gateway.toObject() });
  },
);

// PUT /api/sip-gateways/:id — update
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(sipGatewayIdParamSchema, 'params'),
  validate(updateSipGatewaySchema),
  async (req: Request, res: Response) => {
    const gateway = await SipGateway.findById(req.params.id);
    if (!gateway) {
      res.status(404).json({ success: false, error: { message: 'Gateway not found', code: 'NOT_FOUND' } });
      return;
    }

    // Deep merge sip/mumble/app sub-objects
    if (req.body.name) gateway.name = req.body.name;
    if (req.body.enabled !== undefined) gateway.enabled = req.body.enabled;
    if (req.body.sip) Object.assign(gateway.sip, req.body.sip);
    if (req.body.mumble) Object.assign(gateway.mumble, req.body.mumble);
    if (req.body.app) Object.assign(gateway.app, req.body.app);

    await gateway.save();
    logger.info(`SIP Gateway updated: ${gateway.name}`);

    res.json({ success: true, data: gateway.toObject() });
  },
);

// DELETE /api/sip-gateways/:id
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(sipGatewayIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const gateway = await SipGateway.findById(req.params.id);
    if (!gateway) {
      res.status(404).json({ success: false, error: { message: 'Gateway not found', code: 'NOT_FOUND' } });
      return;
    }

    // Remove container and config
    await dockerService.removeContainer(gateway);
    await SipGateway.findByIdAndDelete(req.params.id);

    logger.info(`SIP Gateway deleted: ${gateway.name}`);
    res.json({ success: true, data: { message: 'Gateway deleted' } });
  },
);

// POST /api/sip-gateways/:id/start
router.post(
  '/:id/start',
  authenticate,
  requireRole('admin'),
  validate(sipGatewayIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const gateway = await SipGateway.findById(req.params.id);
    if (!gateway) {
      res.status(404).json({ success: false, error: { message: 'Gateway not found', code: 'NOT_FOUND' } });
      return;
    }

    try {
      const status = await dockerService.startContainer(gateway);
      res.json({ success: true, data: { message: 'Gateway started', containerStatus: status } });
    } catch (error) {
      logger.error('Failed to start gateway container', { error: (error as Error).message });
      res.status(500).json({
        success: false,
        error: { message: `Failed to start: ${(error as Error).message}` },
      });
    }
  },
);

// POST /api/sip-gateways/:id/stop
router.post(
  '/:id/stop',
  authenticate,
  requireRole('admin'),
  validate(sipGatewayIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const gateway = await SipGateway.findById(req.params.id);
    if (!gateway) {
      res.status(404).json({ success: false, error: { message: 'Gateway not found', code: 'NOT_FOUND' } });
      return;
    }

    try {
      const status = await dockerService.stopContainer(gateway);
      res.json({ success: true, data: { message: 'Gateway stopped', containerStatus: status } });
    } catch (error) {
      logger.error('Failed to stop gateway container', { error: (error as Error).message });
      res.status(500).json({
        success: false,
        error: { message: `Failed to stop: ${(error as Error).message}` },
      });
    }
  },
);

// POST /api/sip-gateways/:id/restart
router.post(
  '/:id/restart',
  authenticate,
  requireRole('admin'),
  validate(sipGatewayIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const gateway = await SipGateway.findById(req.params.id);
    if (!gateway) {
      res.status(404).json({ success: false, error: { message: 'Gateway not found', code: 'NOT_FOUND' } });
      return;
    }

    try {
      const status = await dockerService.restartContainer(gateway);
      res.json({ success: true, data: { message: 'Gateway restarted', containerStatus: status } });
    } catch (error) {
      logger.error('Failed to restart gateway container', { error: (error as Error).message });
      res.status(500).json({
        success: false,
        error: { message: `Failed to restart: ${(error as Error).message}` },
      });
    }
  },
);

// GET /api/sip-gateways/:id/logs
router.get(
  '/:id/logs',
  authenticate,
  requireRole('admin'),
  validate(sipGatewayIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const gateway = await SipGateway.findById(req.params.id);
    if (!gateway) {
      res.status(404).json({ success: false, error: { message: 'Gateway not found', code: 'NOT_FOUND' } });
      return;
    }

    try {
      const tail = Math.min(500, Math.max(10, parseInt(req.query.tail as string) || 100));
      const logs = await dockerService.getContainerLogs(gateway, tail);
      res.json({ success: true, data: { logs } });
    } catch (error) {
      logger.error('Failed to get gateway logs', { error: (error as Error).message });
      res.status(500).json({
        success: false,
        error: { message: `Failed to get logs: ${(error as Error).message}` },
      });
    }
  },
);

export default router;
