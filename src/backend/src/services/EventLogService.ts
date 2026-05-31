import { Server as SocketIOServer } from 'socket.io';
import { EventLog } from '../models/EventLog';
import { SOCKET_ROOMS, SOCKET_EVENTS } from './constants';
import { pushNotificationService, PUSH_EVENTS } from './PushNotificationService';
import { logger } from '../utils/logger';

const SECURITY_EVENT_TYPES = new Set([
  'auth:login_fail',
  'auth:unauthorized',
  'device:api_key_invalid',
  'device:unregistered_access',
  'user:unapproved_access',
]);

interface LogEventParams {
  eventType: string;
  actorId?: string;
  actorType?: 'manager' | 'user' | 'device' | 'system';
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
}

class EventLogService {
  private io: SocketIOServer | null = null;

  setSocketServer(io: SocketIOServer): void {
    this.io = io;
  }

  async logEvent(params: LogEventParams): Promise<void> {
    try {
      const eventLog = await EventLog.create({
        ...params,
        timestamp: new Date(),
      });

      // Emit to connected clients in the logs room
      if (this.io) {
        this.io.to(SOCKET_ROOMS.LOGS).emit(SOCKET_EVENTS.LOG_NEW, {
          _id: eventLog._id,
          eventType: eventLog.eventType,
          actorId: eventLog.actorId,
          actorType: eventLog.actorType,
          targetType: eventLog.targetType,
          targetId: eventLog.targetId,
          details: eventLog.details,
          timestamp: eventLog.timestamp,
        });
      }

      logger.debug(`Event logged: ${params.eventType}`, {
        actorType: params.actorType,
        targetType: params.targetType,
      });

      if (SECURITY_EVENT_TYPES.has(params.eventType)) {
        pushNotificationService.notifyByEventType(PUSH_EVENTS.SECURITY_ALERT, {
          title: 'Security Alert',
          body: `${params.eventType}${params.details?.ip ? ` from ${params.details.ip}` : ''}`,
          url: '/logs',
          data: { eventType: params.eventType, event: PUSH_EVENTS.SECURITY_ALERT },
        }).catch((err) => logger.error('Failed to send security push', { error: (err as Error).message }));
      }
    } catch (error) {
      logger.error('Failed to log event:', error);
    }
  }
}

export const eventLogService = new EventLogService();
