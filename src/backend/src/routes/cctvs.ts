import { Router, Request, Response } from 'express';
import axios from 'axios';
import { parse } from 'csv-parse/sync';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { createCctvSchema, updateCctvSchema, cctvIdParamSchema, importCctvSchema } from '../validators/cctvs';
import { Cctv } from '../models/Cctv';
import { logger } from '../utils/logger';

const router: ReturnType<typeof Router> = Router();

// GET /api/cctvs — list all with pagination + filter
router.get('/', authenticate, async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit as string) || 100));
  const skip = (page - 1) * limit;
  const source = req.query.source as string;
  const search = req.query.search as string;

  const filter: any = {};
  if (source) filter.source = source;
  if (search) filter.name = { $regex: search, $options: 'i' };

  const [cctvs, total] = await Promise.all([
    Cctv.find(filter).sort({ cctvId: 1 }).skip(skip).limit(limit).lean(),
    Cctv.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: cctvs,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// GET /api/cctvs/sources — list distinct sources
router.get('/sources', authenticate, async (_req: Request, res: Response) => {
  const sources = await Cctv.distinct('source');
  res.json({ success: true, data: sources });
});

// GET /api/cctvs/:id
router.get('/:id', authenticate, validate(cctvIdParamSchema, 'params'), async (req: Request, res: Response) => {
  const cctv = await Cctv.findById(req.params.id).lean();
  if (!cctv) {
    res.status(404).json({ success: false, error: { message: 'CCTV not found', code: 'NOT_FOUND' } });
    return;
  }
  res.json({ success: true, data: cctv });
});

// POST /api/cctvs — create single
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createCctvSchema),
  async (req: Request, res: Response) => {
    const cctv = await Cctv.create(req.body);
    res.status(201).json({ success: true, data: cctv.toObject() });
  },
);

// POST /api/cctvs/import — bulk import from CSV URL or raw CSV
router.post(
  '/import',
  authenticate,
  requireRole('admin'),
  validate(importCctvSchema),
  async (req: Request, res: Response) => {
    try {
      const { source, url, csv: rawCsv } = req.body;

      let csvText: string;
      if (url) {
        const response = await axios.get(url, { timeout: 30000 });
        csvText = response.data;
      } else {
        csvText = rawCsv;
      }

      const records = parse(csvText, { columns: true, skip_empty_lines: true, trim: true });

      const docs = records.map((row: any) => {
        // Normalize columns from both CSV formats
        const cctvId = row.id || row.No || row.cctvId || '';
        const name = row.name || row.Name || '';
        const lat = parseFloat(row.lat || row.Lat || '0');
        const lng = parseFloat(row.lng || row.Lon || row.lon || '0');
        const streamUrl = row.streamUrl || row['Stream URL'] || row.stream_url || '';
        const status = (row.status || row.Status || 'unknown').toLowerCase();

        return {
          cctvId: `${source}-${cctvId}`.replace(/\s+/g, ''),
          name,
          lat,
          lng,
          streamUrl,
          status: ['online', 'offline'].includes(status) ? status : 'unknown',
          source,
          tags: [],
        };
      }).filter((d: any) => d.name && d.streamUrl && d.lat && d.lng);

      // Upsert each document
      let imported = 0;
      let updated = 0;
      for (const doc of docs) {
        const result = await Cctv.updateOne(
          { cctvId: doc.cctvId },
          { $set: doc },
          { upsert: true },
        );
        if (result.upsertedCount > 0) imported++;
        else if (result.modifiedCount > 0) updated++;
      }

      logger.info(`CCTV import: ${imported} new, ${updated} updated from source "${source}"`);

      res.json({
        success: true,
        data: { imported, updated, total: docs.length },
      });
    } catch (error: any) {
      logger.error('CCTV import failed:', error);
      res.status(500).json({
        success: false,
        error: { message: error.message || 'Import failed', code: 'IMPORT_FAILED' },
      });
    }
  },
);

// PUT /api/cctvs/:id
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(cctvIdParamSchema, 'params'),
  validate(updateCctvSchema),
  async (req: Request, res: Response) => {
    const cctv = await Cctv.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();

    if (!cctv) {
      res.status(404).json({ success: false, error: { message: 'CCTV not found', code: 'NOT_FOUND' } });
      return;
    }
    res.json({ success: true, data: cctv });
  },
);

// DELETE /api/cctvs/:id
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(cctvIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const cctv = await Cctv.findByIdAndDelete(req.params.id).lean();
    if (!cctv) {
      res.status(404).json({ success: false, error: { message: 'CCTV not found', code: 'NOT_FOUND' } });
      return;
    }
    res.json({ success: true, data: { message: 'CCTV deleted' } });
  },
);

export default router;
