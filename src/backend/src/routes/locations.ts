import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { traccarService } from '../services/TraccarService';
import { Device } from '../models/Device';

const router: ReturnType<typeof Router> = Router();

// GET /api/locations — all latest positions
router.get('/', authenticate, async (_req: Request, res: Response) => {
  try {
    const positions = await traccarService.getPositions();
    res.json({ success: true, data: positions });
  } catch (error) {
    res.status(503).json({
      success: false,
      error: { message: 'Traccar service unavailable', code: 'TRACCAR_UNAVAILABLE' },
    });
  }
});

// GET /api/locations/:deviceId — position history
router.get('/:deviceId', authenticate, async (req: Request, res: Response) => {
  const { from, to } = req.query as { from?: string; to?: string };

  if (!from || !to) {
    res.status(400).json({
      success: false,
      error: { message: 'Query params "from" and "to" are required (ISO 8601)', code: 'VALIDATION_ERROR' },
    });
    return;
  }

  // Look up traccarId from device
  const device = await Device.findById(req.params.deviceId).lean();
  if (!device || !device.traccarId) {
    res.status(404).json({
      success: false,
      error: { message: 'Device not found or has no Traccar ID', code: 'NOT_FOUND' },
    });
    return;
  }

  const history = await traccarService.getPositionHistory(device.traccarId, from, to);
  res.json({ success: true, data: history });
});

export default router;
