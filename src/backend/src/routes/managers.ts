import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { createManagerSchema, updateManagerSchema, managerIdParamSchema } from '../validators/managers';
import { Manager } from '../models/Manager';
import { eventLogService } from '../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// GET /api/managers — list all managers (admin only)
router.get('/', authenticate, requireRole('admin'), async (_req: Request, res: Response) => {
  const managers = await Manager.find().select('-refreshToken').sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: managers });
});

// GET /api/managers/:id
router.get(
  '/:id',
  authenticate,
  validate(managerIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const manager = await Manager.findById(req.params.id).select('-refreshToken').lean();
    if (!manager) {
      res.status(404).json({ success: false, error: { message: 'Manager not found', code: 'NOT_FOUND' } });
      return;
    }
    res.json({ success: true, data: manager });
  },
);

// POST /api/managers — create (admin only)
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createManagerSchema),
  async (req: Request, res: Response) => {
    const existing = await Manager.findOne({ email: req.body.email }).lean();
    if (existing) {
      res.status(409).json({ success: false, error: { message: 'Email already registered', code: 'DUPLICATE' } });
      return;
    }

    const manager = await Manager.create(req.body);

    await eventLogService.logEvent({
      eventType: 'manager.created',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'manager',
      targetId: manager._id.toString(),
      details: { email: manager.email, role: manager.role },
    });

    const result = manager.toObject();
    delete (result as any).refreshToken;
    res.status(201).json({ success: true, data: result });
  },
);

// PUT /api/managers/:id — update (admin only)
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(managerIdParamSchema, 'params'),
  validate(updateManagerSchema),
  async (req: Request, res: Response) => {
    const manager = await Manager.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).select('-refreshToken').lean();

    if (!manager) {
      res.status(404).json({ success: false, error: { message: 'Manager not found', code: 'NOT_FOUND' } });
      return;
    }

    await eventLogService.logEvent({
      eventType: 'manager.updated',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'manager',
      targetId: String(req.params.id),
      details: req.body,
    });

    res.json({ success: true, data: manager });
  },
);

// DELETE /api/managers/:id — delete (admin only, prevent self-deletion)
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(managerIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    if (req.params.id === req.jwtPayload!.id) {
      res.status(400).json({ success: false, error: { message: 'Cannot delete your own account', code: 'SELF_DELETE' } });
      return;
    }

    const manager = await Manager.findByIdAndDelete(req.params.id).lean();
    if (!manager) {
      res.status(404).json({ success: false, error: { message: 'Manager not found', code: 'NOT_FOUND' } });
      return;
    }

    await eventLogService.logEvent({
      eventType: 'manager.deleted',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'manager',
      targetId: String(req.params.id),
    });

    res.json({ success: true, data: { message: 'Manager deleted' } });
  },
);

// POST /api/managers/:id/approve — approve pending user (admin only)
router.post(
  '/:id/approve',
  authenticate,
  requireRole('admin'),
  validate(managerIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const manager = await Manager.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'approved' } },
      { new: true, runValidators: true },
    ).select('-refreshToken').lean();

    if (!manager) {
      res.status(404).json({ success: false, error: { message: 'Manager not found', code: 'NOT_FOUND' } });
      return;
    }

    await eventLogService.logEvent({
      eventType: 'manager.approved',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'manager',
      targetId: String(req.params.id),
      details: { email: manager.email },
    });

    res.json({ success: true, data: manager });
  },
);

// POST /api/managers/:id/reject — reject pending user (admin only)
router.post(
  '/:id/reject',
  authenticate,
  requireRole('admin'),
  validate(managerIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const manager = await Manager.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'rejected' } },
      { new: true, runValidators: true },
    ).select('-refreshToken').lean();

    if (!manager) {
      res.status(404).json({ success: false, error: { message: 'Manager not found', code: 'NOT_FOUND' } });
      return;
    }

    await eventLogService.logEvent({
      eventType: 'manager.rejected',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
      targetType: 'manager',
      targetId: String(req.params.id),
      details: { email: manager.email },
    });

    res.json({ success: true, data: manager });
  },
);

export default router;
