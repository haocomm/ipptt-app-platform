import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { logRetentionSchema } from '../validators/logs';
import mongoose from 'mongoose';

const router: ReturnType<typeof Router> = Router();

// GET /api/settings/log-retention — get current retention setting
router.get('/log-retention', authenticate, async (_req: Request, res: Response) => {
  try {
    const db = mongoose.connection.db;
    if (!db) {
      res.status(503).json({ success: false, error: { message: 'Database not ready', code: 'DB_NOT_READY' } });
      return;
    }
    const indexes = await db.collection('eventlogs').indexes();
    const ttlIndex = indexes.find((idx: any) => idx.expireAfterSeconds !== undefined);
    const retentionDays = ttlIndex?.expireAfterSeconds ? Math.round(ttlIndex.expireAfterSeconds / 86400) : 90;

    res.json({ success: true, data: { retentionDays } });
  } catch {
    res.json({ success: true, data: { retentionDays: 90 } });
  }
});

// PUT /api/settings/log-retention — update retention (admin only)
router.put(
  '/log-retention',
  authenticate,
  requireRole('admin'),
  validate(logRetentionSchema),
  async (req: Request, res: Response) => {
    try {
      const { retentionDays } = req.body;
      const db = mongoose.connection.db;
      if (!db) {
        res.status(503).json({ success: false, error: { message: 'Database not ready', code: 'DB_NOT_READY' } });
        return;
      }

      await db.command({
        collMod: 'eventlogs',
        index: {
          keyPattern: { timestamp: 1 },
          expireAfterSeconds: retentionDays * 86400,
        },
      });

      res.json({ success: true, data: { retentionDays, message: `Log retention set to ${retentionDays} days` } });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { message: err.message || 'Failed to update retention', code: 'RETENTION_UPDATE_FAILED' },
      });
    }
  },
);

export default router;
