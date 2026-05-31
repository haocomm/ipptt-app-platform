import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { authenticateDeviceApiKey } from '../middleware/deviceApiKey';
import { validate } from '../middleware/validate';
import { idempotencyMiddleware } from '../middleware/idempotency';
import {
  createTemplateSchema,
  updateTemplateSchema,
  assignTemplateSchema,
  deviceIdParamSchema,
  templateIdParamSchema,
  rollbackParamSchema,
} from '../validators/provision';
import { ConfigTemplate } from '../models/ConfigTemplate';
import { provisionService } from '../services/ProvisionService';
import { eventLogService } from '../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// ========================
// TEMPLATE ROUTES
// ========================

// GET /api/provision/templates — list all templates
router.get('/templates', authenticate, async (_req: Request, res: Response) => {
  const templates = await ConfigTemplate.find().sort({ name: 1 }).lean();
  res.json({ success: true, data: templates });
});

// POST /api/provision/templates — create template (admin)
router.post(
  '/templates',
  authenticate,
  requireRole('admin'),
  validate(createTemplateSchema),
  idempotencyMiddleware,
  async (req: Request, res: Response) => {
    // Validate XML
    const validation = await provisionService.validateXml(req.body.templateXml);
    if (!validation.valid) {
      res.status(400).json({
        success: false,
        error: { message: `Invalid XML: ${validation.error}`, code: 'INVALID_XML' },
      });
      return;
    }

    const template = await ConfigTemplate.create(req.body);

    await eventLogService.logEvent({
      eventType: 'provision.template_created',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'config_template',
      targetId: template._id.toString(),
      details: { name: template.name },
    });

    res.status(201).json({ success: true, data: template.toObject() });
  },
);

// PUT /api/provision/templates/:id — update template (admin)
router.put(
  '/templates/:id',
  authenticate,
  requireRole('admin'),
  validate(templateIdParamSchema, 'params'),
  validate(updateTemplateSchema),
  idempotencyMiddleware,
  async (req: Request, res: Response) => {
    if (req.body.templateXml) {
      const validation = await provisionService.validateXml(req.body.templateXml);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          error: { message: `Invalid XML: ${validation.error}`, code: 'INVALID_XML' },
        });
        return;
      }
    }

    const template = await ConfigTemplate.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();

    if (!template) {
      res.status(404).json({ success: false, error: { message: 'Template not found', code: 'NOT_FOUND' } });
      return;
    }

    await eventLogService.logEvent({
      eventType: 'provision.template_updated',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'config_template',
      targetId: String(req.params.id),
      details: { name: template.name },
    });

    res.json({ success: true, data: template });
  },
);

// DELETE /api/provision/templates/:id — delete template (admin)
router.delete(
  '/templates/:id',
  authenticate,
  requireRole('admin'),
  validate(templateIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const template = await ConfigTemplate.findByIdAndDelete(req.params.id).lean();
    if (!template) {
      res.status(404).json({ success: false, error: { message: 'Template not found', code: 'NOT_FOUND' } });
      return;
    }

    await eventLogService.logEvent({
      eventType: 'provision.template_deleted',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'config_template',
      targetId: String(req.params.id),
      details: { name: template.name },
    });

    res.json({ success: true, data: { message: 'Template deleted' } });
  },
);

// ========================
// DEVICE CONFIG ROUTES
// ========================

// GET /api/provision/:deviceId/config.xml — pull latest config (device API key auth)
router.get(
  '/:deviceId/config.xml',
  validate(deviceIdParamSchema, 'params'),
  authenticateDeviceApiKey,
  async (req: Request, res: Response) => {
    const config = await provisionService.getLatestConfig(String(req.params.deviceId));
    if (!config) {
      res.status(404).json({ success: false, error: { message: 'No config found for this device', code: 'NOT_FOUND' } });
      return;
    }

    res.set('Content-Type', 'application/xml');
    res.send(config.configXml);
  },
);

// POST /api/provision/:deviceId/assign — assign template to device (admin, JWT auth)
router.post(
  '/:deviceId/assign',
  authenticate,
  requireRole('admin'),
  validate(deviceIdParamSchema, 'params'),
  validate(assignTemplateSchema),
  async (req: Request, res: Response) => {
    try {
      const deviceId = String(req.params.deviceId);
      const config = await provisionService.assignTemplate(
        deviceId,
        req.body.templateId,
        req.body.variableOverrides,
        req.jwtPayload!.id,
      );

      await eventLogService.logEvent({
        eventType: 'provision.config_assigned',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'device',
        targetId: deviceId,
        details: { templateId: req.body.templateId, version: config.version },
      });

      res.status(201).json({ success: true, data: config.toObject() });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { message: err.message, code: 'ASSIGN_FAILED' },
      });
    }
  },
);

// GET /api/provision/:deviceId/history — config version history (JWT auth)
router.get(
  '/:deviceId/history',
  authenticate,
  validate(deviceIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const history = await provisionService.getConfigHistory(String(req.params.deviceId));
    res.json({ success: true, data: history });
  },
);

// POST /api/provision/:deviceId/rollback/:version — rollback to a previous version (admin)
router.post(
  '/:deviceId/rollback/:version',
  authenticate,
  requireRole('admin'),
  validate(rollbackParamSchema, 'params'),
  async (req: Request, res: Response) => {
    try {
      const deviceId = String(req.params.deviceId);
      const versionNum = parseInt(String(req.params.version), 10);
      const config = await provisionService.rollbackToVersion(
        deviceId,
        versionNum,
        req.jwtPayload!.id,
      );

      await eventLogService.logEvent({
        eventType: 'provision.config_rollback',
        actorId: req.jwtPayload!.id,
        actorType: 'manager',
        targetType: 'device',
        targetId: deviceId,
        details: { rolledBackToVersion: versionNum, newVersion: config.version },
      });

      res.status(201).json({ success: true, data: config.toObject() });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { message: err.message, code: 'ROLLBACK_FAILED' },
      });
    }
  },
);

export default router;
