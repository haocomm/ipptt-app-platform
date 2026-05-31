import { Router, Request, Response } from 'express';
import { Manager } from '../models/Manager';
import { validate } from '../middleware/validate';
import { updateNotificationPreferencesSchema } from '../validators/notificationPreferences';
import { logger } from '../utils/logger';

const router: ReturnType<typeof Router> = Router();

// Default preferences returned when a manager has no notificationPreferences field
const DEFAULT_PREFERENCES = {
  geofenceAlert: true,
  deviceOffline: true,
  securityAlert: true,
  masterDisabled: false,
};

// GET /api/notifications/preferences — return current preferences for authenticated manager
router.get('/preferences', async (req: Request, res: Response) => {
  const managerId = req.jwtPayload?.id;
  if (!managerId) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required', code: 'UNAUTHORIZED' },
    });
    return;
  }

  try {
    const manager = await Manager.findById(managerId)
      .select('notificationPreferences')
      .lean();

    const preferences = manager?.notificationPreferences || DEFAULT_PREFERENCES;

    res.json({ success: true, data: preferences });
  } catch (error) {
    logger.error('Failed to fetch notification preferences', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: { message: 'Failed to fetch preferences', code: 'PREFERENCES_ERROR' },
    });
  }
});

// PUT /api/notifications/preferences — update preferences atomically (partial update supported)
router.put(
  '/preferences',
  validate(updateNotificationPreferencesSchema),
  async (req: Request, res: Response) => {
    const managerId = req.jwtPayload?.id;
    if (!managerId) {
      res.status(401).json({
        success: false,
        error: { message: 'Authentication required', code: 'UNAUTHORIZED' },
      });
      return;
    }

    try {
      const body = req.body as {
        geofenceAlert?: boolean;
        deviceOffline?: boolean;
        securityAlert?: boolean;
        masterDisabled?: boolean;
      };

      // Build $set object with dotted paths for atomic partial update
      const setFields: Record<string, boolean> = {};
      if (body.geofenceAlert !== undefined) setFields['notificationPreferences.geofenceAlert'] = body.geofenceAlert;
      if (body.deviceOffline !== undefined) setFields['notificationPreferences.deviceOffline'] = body.deviceOffline;
      if (body.securityAlert !== undefined) setFields['notificationPreferences.securityAlert'] = body.securityAlert;
      if (body.masterDisabled !== undefined) setFields['notificationPreferences.masterDisabled'] = body.masterDisabled;

      if (Object.keys(setFields).length === 0) {
        // No fields to update — return current preferences
        const manager = await Manager.findById(managerId)
          .select('notificationPreferences')
          .lean();
        const preferences = manager?.notificationPreferences || DEFAULT_PREFERENCES;
        res.json({ success: true, data: preferences });
        return;
      }

      const updated = await Manager.findByIdAndUpdate(
        managerId,
        { $set: setFields },
        { new: true },
      ).select('notificationPreferences').lean();

      const preferences = updated?.notificationPreferences || DEFAULT_PREFERENCES;
      logger.debug(`Notification preferences updated for manager ${managerId}`);

      res.json({ success: true, data: preferences });
    } catch (error) {
      logger.error('Failed to update notification preferences', { error: (error as Error).message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to update preferences', code: 'PREFERENCES_ERROR' },
      });
    }
  },
);

export default router;
