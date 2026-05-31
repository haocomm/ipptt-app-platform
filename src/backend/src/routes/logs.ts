import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { logQuerySchema } from '../validators/logs';
import { EventLog } from '../models/EventLog';
import mongoose from 'mongoose';

const router: ReturnType<typeof Router> = Router();

// Build filter query from validated query params
function buildFilter(query: Record<string, any>) {
  const filter: Record<string, any> = {};

  if (query.eventType) {
    filter.eventType = query.eventType;
  }
  if (query.actorId) {
    filter.actorId = query.actorId;
  }
  if (query.targetType) {
    filter.targetType = query.targetType;
  }
  if (query.dateFrom || query.dateTo) {
    filter.timestamp = {};
    if (query.dateFrom) filter.timestamp.$gte = new Date(query.dateFrom);
    if (query.dateTo) filter.timestamp.$lte = new Date(query.dateTo);
  }
  if (query.search) {
    filter.$or = [
      { eventType: { $regex: query.search, $options: 'i' } },
      { targetType: { $regex: query.search, $options: 'i' } },
      { targetId: { $regex: query.search, $options: 'i' } },
    ];
  }

  return filter;
}

// GET /api/logs — paginated list with filters
router.get(
  '/',
  authenticate,
  validate(logQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
    const skip = (page - 1) * limit;

    const filter = buildFilter(req.query);

    const [logs, total] = await Promise.all([
      EventLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
      EventLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  },
);

// GET /api/logs/export — CSV download
router.get(
  '/export',
  authenticate,
  validate(logQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    const filter = buildFilter(req.query);
    const logs = await EventLog.find(filter).sort({ timestamp: -1 }).limit(10000).lean();

    // Build CSV
    const header = 'timestamp,eventType,actorId,actorType,targetType,targetId,details';
    const rows = logs.map((log) => {
      const details = log.details ? JSON.stringify(log.details).replace(/"/g, '""') : '';
      return [
        log.timestamp?.toISOString() || '',
        log.eventType || '',
        log.actorId || '',
        log.actorType || '',
        log.targetType || '',
        log.targetId || '',
        `"${details}"`,
      ].join(',');
    });

    const csv = [header, ...rows].join('\n');

    res.set('Content-Type', 'text/csv');
    res.set('Content-Disposition', 'attachment; filename="event-logs.csv"');
    res.send(csv);
  },
);

// GET /api/logs/event-types — get distinct event types for filter dropdown
router.get('/event-types', authenticate, async (_req: Request, res: Response) => {
  const types = await EventLog.distinct('eventType');
  res.json({ success: true, data: types.sort() });
});

export default router;
