import { Request, Response, NextFunction } from 'express';
import { Manager } from '../models/Manager';
import '../types/express';

export async function requireApproved(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.jwtPayload) {
      res.status(401).json({
        success: false,
        error: { message: 'Authentication required', code: 'UNAUTHORIZED' },
      });
      return;
    }

    const manager = await Manager.findById(req.jwtPayload.id).select('status').lean();

    if (!manager) {
      res.status(401).json({
        success: false,
        error: { message: 'User not found', code: 'NOT_FOUND' },
      });
      return;
    }

    if (manager.status === 'pending') {
      res.status(403).json({
        success: false,
        error: { message: 'Your account is pending admin approval', code: 'PENDING_APPROVAL' },
      });
      return;
    }

    if (manager.status === 'rejected') {
      res.status(403).json({
        success: false,
        error: { message: 'Your account has been rejected', code: 'ACCOUNT_REJECTED' },
      });
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}
