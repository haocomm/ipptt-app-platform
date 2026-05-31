import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { createAiBotSchema, updateAiBotSchema, aiBotIdParamSchema } from '../validators/aiBots';
import { AiBot } from '../models/AiBot';
import { aiBotDockerService } from '../services/AiBotDockerService';
import { logger } from '../utils/logger';

const router: ReturnType<typeof Router> = Router();

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .substring(0, 40);
}

// GET /api/ai-bots — list all with live status
router.get('/', authenticate, async (_req: Request, res: Response) => {
  const bots = await AiBot.find().sort({ name: 1 }).lean();

  const results = await Promise.all(
    bots.map(async (bot) => {
      const containerStatus = await aiBotDockerService.getContainerStatus(bot as any);
      return {
        ...bot,
        geminiApiKey: '••••••••',
        containerStatus,
      };
    }),
  );

  res.json({ success: true, data: results });
});

// GET /api/ai-bots/:id
router.get(
  '/:id',
  authenticate,
  validate(aiBotIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const bot = await AiBot.findById(req.params.id).lean();
    if (!bot) {
      res.status(404).json({ success: false, error: { message: 'Bot not found', code: 'NOT_FOUND' } });
      return;
    }
    const containerStatus = await aiBotDockerService.getContainerStatus(bot as any);
    res.json({
      success: true,
      data: { ...bot, geminiApiKey: '••••••••', containerStatus },
    });
  },
);

// POST /api/ai-bots — create
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate(createAiBotSchema),
  async (req: Request, res: Response) => {
    const containerName = `ipptt-aibot-${toSlug(req.body.name)}`;

    const existing = await AiBot.findOne({ containerName });
    if (existing) {
      res.status(409).json({
        success: false,
        error: { message: 'A bot with a similar name already exists', code: 'DUPLICATE' },
      });
      return;
    }

    const bot = await AiBot.create({ ...req.body, containerName });
    logger.info(`AI Bot created: ${bot.name}`);
    res.status(201).json({ success: true, data: bot.toObject() });
  },
);

// PUT /api/ai-bots/:id — update
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(aiBotIdParamSchema, 'params'),
  validate(updateAiBotSchema),
  async (req: Request, res: Response) => {
    const bot = await AiBot.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean();

    if (!bot) {
      res.status(404).json({ success: false, error: { message: 'Bot not found', code: 'NOT_FOUND' } });
      return;
    }

    logger.info(`AI Bot updated: ${bot.name}`);
    res.json({ success: true, data: bot });
  },
);

// DELETE /api/ai-bots/:id
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validate(aiBotIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const bot = await AiBot.findById(req.params.id);
    if (!bot) {
      res.status(404).json({ success: false, error: { message: 'Bot not found', code: 'NOT_FOUND' } });
      return;
    }

    await aiBotDockerService.removeContainer(bot);
    await AiBot.findByIdAndDelete(req.params.id);

    logger.info(`AI Bot deleted: ${bot.name}`);
    res.json({ success: true, data: { message: 'Bot deleted' } });
  },
);

// POST /api/ai-bots/:id/start
router.post(
  '/:id/start',
  authenticate,
  requireRole('admin'),
  validate(aiBotIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const bot = await AiBot.findById(req.params.id);
    if (!bot) {
      res.status(404).json({ success: false, error: { message: 'Bot not found', code: 'NOT_FOUND' } });
      return;
    }
    try {
      const status = await aiBotDockerService.startContainer(bot);
      res.json({ success: true, data: { message: 'Bot started', containerStatus: status } });
    } catch (error) {
      logger.error('Failed to start AI Bot', { error: (error as Error).message });
      res.status(500).json({ success: false, error: { message: `Failed to start: ${(error as Error).message}` } });
    }
  },
);

// POST /api/ai-bots/:id/stop
router.post(
  '/:id/stop',
  authenticate,
  requireRole('admin'),
  validate(aiBotIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const bot = await AiBot.findById(req.params.id);
    if (!bot) {
      res.status(404).json({ success: false, error: { message: 'Bot not found', code: 'NOT_FOUND' } });
      return;
    }
    try {
      const status = await aiBotDockerService.stopContainer(bot);
      res.json({ success: true, data: { message: 'Bot stopped', containerStatus: status } });
    } catch (error) {
      logger.error('Failed to stop AI Bot', { error: (error as Error).message });
      res.status(500).json({ success: false, error: { message: `Failed to stop: ${(error as Error).message}` } });
    }
  },
);

// POST /api/ai-bots/:id/restart
router.post(
  '/:id/restart',
  authenticate,
  requireRole('admin'),
  validate(aiBotIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const bot = await AiBot.findById(req.params.id);
    if (!bot) {
      res.status(404).json({ success: false, error: { message: 'Bot not found', code: 'NOT_FOUND' } });
      return;
    }
    try {
      const status = await aiBotDockerService.restartContainer(bot);
      res.json({ success: true, data: { message: 'Bot restarted', containerStatus: status } });
    } catch (error) {
      logger.error('Failed to restart AI Bot', { error: (error as Error).message });
      res.status(500).json({ success: false, error: { message: `Failed to restart: ${(error as Error).message}` } });
    }
  },
);

// GET /api/ai-bots/:id/logs
router.get(
  '/:id/logs',
  authenticate,
  requireRole('admin'),
  validate(aiBotIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    const bot = await AiBot.findById(req.params.id);
    if (!bot) {
      res.status(404).json({ success: false, error: { message: 'Bot not found', code: 'NOT_FOUND' } });
      return;
    }
    try {
      const tail = Math.min(500, Math.max(10, parseInt(req.query.tail as string) || 100));
      const logs = await aiBotDockerService.getContainerLogs(bot, tail);
      res.json({ success: true, data: { logs } });
    } catch (error) {
      logger.error('Failed to get AI Bot logs', { error: (error as Error).message });
      res.status(500).json({ success: false, error: { message: `Failed to get logs: ${(error as Error).message}` } });
    }
  },
);

export default router;
