import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { IdempotencyRecord } from '../models/IdempotencyRecord';
import { logger } from '../utils/logger';

export function idempotencyMiddleware(req: Request, res: Response, next: NextFunction): void {
  const idempotencyKey = req.headers['idempotency-key'] as string | undefined;

  // Pass-through if no idempotency key
  if (!idempotencyKey) {
    next();
    return;
  }

  const bodyHash = crypto.createHash('sha256').update(JSON.stringify(req.body)).digest('hex');
  const managerId = req.jwtPayload?.id || 'anonymous';

  IdempotencyRecord.findOneAndUpdate(
    { key: idempotencyKey },
    {
      $setOnInsert: {
        key: idempotencyKey,
        bodyHash,
        managerId,
        statusCode: null,
        responseBody: null,
      },
    },
    { upsert: true, new: true },
  )
    .then((record) => {
      if (record.statusCode !== null) {
        // Existing completed record
        if (record.bodyHash !== bodyHash) {
          res.status(409).json({
            success: false,
            error: {
              message: 'Idempotency key conflict: request body differs from original',
              code: 'IDEMPOTENCY_CONFLICT',
            },
          });
          return;
        }

        // Body hash matches — return cached response
        res.status(record.statusCode).json(record.responseBody);
        return;
      }

      // New record: intercept res.json to capture response
      const originalJson = res.json.bind(res);
      res.json = function (body: any) {
        IdempotencyRecord.updateOne(
          { key: idempotencyKey },
          { $set: { statusCode: res.statusCode, responseBody: body } },
        ).catch((err) => {
          logger.warn('Failed to update idempotency record', { error: (err as Error).message });
        });

        return originalJson(body);
      };

      next();
    })
    .catch(next);
}
