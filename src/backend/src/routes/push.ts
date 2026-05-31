import { Router, Request, Response } from 'express';
import { PushSubscription } from '../models/PushSubscription';
import { validate } from '../middleware/validate';
import { subscribeSchema, unsubscribeSchema } from '../validators/push';
import { config } from '../config';
import { logger } from '../utils/logger';

const router: ReturnType<typeof Router> = Router();

// GET /api/push/vapid-key — return public VAPID key for client-side subscription
router.get('/vapid-key', (_req: Request, res: Response) => {
  if (!config.vapid.publicKey) {
    res.status(503).json({
      success: false,
      error: { message: 'Push notifications not configured', code: 'VAPID_NOT_CONFIGURED' },
    });
    return;
  }
  res.json({ success: true, data: { publicKey: config.vapid.publicKey } });
});

// POST /api/push/subscribe — save a push subscription for the logged-in manager
router.post('/subscribe', validate(subscribeSchema), async (req: Request, res: Response) => {
  const managerId = req.jwtPayload?.id;
  if (!managerId) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required', code: 'UNAUTHORIZED' },
    });
    return;
  }

  const { endpoint, keys } = req.body;
  const userAgent = req.headers['user-agent'];

  try {
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { managerId, endpoint, keys, userAgent },
      { upsert: true, new: true }
    );
    logger.debug(`Push subscription saved for manager ${managerId}`);
    res.json({ success: true, data: { subscribed: true } });
  } catch (error) {
    logger.error('Failed to save push subscription', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: { message: 'Failed to save subscription', code: 'SUBSCRIPTION_ERROR' },
    });
  }
});

// POST /api/push/unsubscribe — remove push subscription
router.post('/unsubscribe', validate(unsubscribeSchema), async (req: Request, res: Response) => {
  const managerId = req.jwtPayload?.id;
  if (!managerId) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required', code: 'UNAUTHORIZED' },
    });
    return;
  }

  const { endpoint } = req.body;

  try {
    await PushSubscription.deleteOne({ endpoint, managerId });
    logger.debug(`Push subscription removed for manager ${managerId}`);
    res.json({ success: true, data: { unsubscribed: true } });
  } catch (error) {
    logger.error('Failed to remove push subscription', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: { message: 'Failed to remove subscription', code: 'SUBSCRIPTION_ERROR' },
    });
  }
});

// GET /api/push/status — check if current user has active push subscriptions
router.get('/status', async (req: Request, res: Response) => {
  const managerId = req.jwtPayload?.id;
  if (!managerId) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required', code: 'UNAUTHORIZED' },
    });
    return;
  }

  try {
    const count = await PushSubscription.countDocuments({ managerId });
    res.json({ success: true, data: { subscribed: count > 0, subscriptionCount: count } });
  } catch (error) {
    logger.error('Failed to check push subscription status', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: { message: 'Failed to check subscription status', code: 'SUBSCRIPTION_ERROR' },
    });
  }
});

// DELETE /api/push/subscriptions — remove all subscriptions for the logged-in manager (used on logout)
router.delete('/subscriptions', async (req: Request, res: Response) => {
  const managerId = req.jwtPayload?.id;
  if (!managerId) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required', code: 'UNAUTHORIZED' },
    });
    return;
  }

  try {
    const result = await PushSubscription.deleteMany({ managerId });
    logger.debug(`Removed ${result.deletedCount} push subscription(s) for manager ${managerId}`);
    res.json({ success: true, data: { removed: result.deletedCount } });
  } catch (error) {
    logger.error('Failed to remove push subscriptions', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: { message: 'Failed to remove subscriptions', code: 'SUBSCRIPTION_ERROR' },
    });
  }
});

export default router;
