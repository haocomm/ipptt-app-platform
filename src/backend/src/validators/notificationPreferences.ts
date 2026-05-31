import { z } from 'zod';

export const updateNotificationPreferencesSchema = z.object({
  geofenceAlert: z.boolean().optional(),
  deviceOffline: z.boolean().optional(),
  securityAlert: z.boolean().optional(),
  masterDisabled: z.boolean().optional(),
});
