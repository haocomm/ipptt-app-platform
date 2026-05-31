import webpush from 'web-push';
import { PushSubscription } from '../models/PushSubscription';
import { Manager } from '../models/Manager';
import { config } from '../config';
import { logger } from '../utils/logger';

// Events that warrant a push notification
export const PUSH_EVENTS = {
  DEVICE_OFFLINE: 'device:offline',
  SECURITY_ALERT: 'security:alert',
  GEOFENCE_ALERT: 'geofence:alert',
} as const;

export type PushEventType = (typeof PUSH_EVENTS)[keyof typeof PUSH_EVENTS];

// Maps PUSH_EVENTS keys to notificationPreferences field paths on Manager model
const PUSH_EVENT_TO_PREF_FIELD: Record<PushEventType, string> = {
  'device:offline': 'deviceOffline',
  'security:alert': 'securityAlert',
  'geofence:alert': 'geofenceAlert',
};

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
  data?: Record<string, unknown>;
}

class PushNotificationService {
  private configured = false;

  constructor() {
    const { publicKey, privateKey, subject } = config.vapid;
    if (publicKey && privateKey) {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      this.configured = true;
      logger.info('Push notification service configured with VAPID keys');
    } else {
      logger.warn('VAPID keys not configured — push notifications disabled');
    }
  }

  /**
   * Send a push notification to a single manager (convenience wrapper).
   */
  async sendToManager(managerId: string, payload: PushPayload): Promise<void> {
    await this.sendPushToManagers([managerId], payload);
  }

  async sendPushToManagers(managerIds: string[], payload: PushPayload): Promise<void> {
    if (!this.configured || managerIds.length === 0) return;

    const subscriptions = await PushSubscription.find({
      managerId: { $in: managerIds },
    }).lean();

    if (subscriptions.length === 0) return;

    const pushData = JSON.stringify(payload);

    const results = await Promise.allSettled(
      subscriptions.map((sub) =>
        webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys as { p256dh: string; auth: string } },
          pushData,
        ),
      ),
    );

    // Remove expired/invalid subscriptions
    const staleEndpoints: string[] = [];
    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        const statusCode = (result.reason as { statusCode?: number })?.statusCode;
        // 410 = subscription expired, 404 = subscription not found
        if (statusCode === 410 || statusCode === 404) {
          staleEndpoints.push(subscriptions[i].endpoint);
        } else {
          logger.error('Push notification failed', {
            endpoint: subscriptions[i].endpoint,
            error: String(result.reason),
          });
        }
      }
    });

    if (staleEndpoints.length > 0) {
      await PushSubscription.deleteMany({ endpoint: { $in: staleEndpoints } });
      logger.debug(`Removed ${staleEndpoints.length} stale push subscription(s)`);
    }
  }

  async notifyAllManagers(eventType: PushEventType, payload: PushPayload): Promise<void> {
    if (!this.configured) return;

    // Get distinct manager IDs that have push subscriptions
    const managers = await PushSubscription.distinct('managerId');
    if (managers.length === 0) return;

    await this.sendPushToManagers(managers, {
      ...payload,
      tag: `${eventType}-${Date.now()}`,
    });
  }

  /**
   * Send push notification for a specific event type, filtering recipients by
   * their notificationPreferences. Managers who disabled this event type or have
   * masterDisabled: true are excluded.
   */
  async notifyByEventType(eventType: PushEventType, payload: PushPayload): Promise<void> {
    if (!this.configured) return;

    const prefField = PUSH_EVENT_TO_PREF_FIELD[eventType];
    if (!prefField) {
      logger.warn(`Unknown push event type: ${eventType} — skipping preference check`);
      await this.notifyAllManagers(eventType, payload);
      return;
    }

    // Step 1: Get all manager IDs that have push subscriptions (single query)
    const managerIds = await PushSubscription.distinct('managerId');
    if (managerIds.length === 0) return;

    // Step 2: Filter by notificationPreferences in a single query batch
    const activeManagers = await Manager.find({
      _id: { $in: managerIds },
      $nor: [{ [`notificationPreferences.masterDisabled`]: true }],
      $and: [
        {
          $or: [
            { [`notificationPreferences.${prefField}`]: { $exists: false } },
            { [`notificationPreferences.${prefField}`]: true },
          ],
        },
      ],
    }).select('_id').lean();

    if (activeManagers.length === 0) return;

    const activeManagerIds = activeManagers.map((m) => m._id.toString());

    await this.sendPushToManagers(activeManagerIds, {
      ...payload,
      tag: `${eventType}-${Date.now()}`,
    });
  }
}

export const pushNotificationService = new PushNotificationService();
