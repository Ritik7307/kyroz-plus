import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';

const JWT_SECRET = process.env.JWT_SECRET || 'kyroz_super_secret_key_123';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
    plan?: string;
    sessionId?: string;
    subscriptionExpiryDate?: Date;
  };
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: 'Access denied. No token provided.' });
    return;
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET) as { userId: string; role: string; plan?: string; sessionId?: string; subscriptionExpiryDate?: Date };

    if (verified.plan === 'Basic') verified.plan = 'Starter';
    if (verified.plan === 'Pro') verified.plan = 'Growth';
    if (verified.plan === 'Elite') verified.plan = 'Scale';

    if (verified.plan !== 'None' && verified.plan !== 'Admin') {
      const isJwtExpired = !verified.subscriptionExpiryDate || new Date() > new Date(verified.subscriptionExpiryDate);
      if (isJwtExpired) {
        // Check live DB before downgrading in case a Razorpay AutoPay webhook renewed the subscription
        const liveUser = await User.findById(verified.userId)
          .select('subscriptionPlan subscriptionExpiryDate')
          .lean() as { subscriptionPlan?: string; subscriptionExpiryDate?: Date } | null;

        const isDbValid = liveUser &&
          liveUser.subscriptionPlan &&
          liveUser.subscriptionPlan !== 'None' &&
          liveUser.subscriptionExpiryDate &&
          new Date(liveUser.subscriptionExpiryDate) > new Date();

        if (isDbValid) {
          verified.plan = liveUser!.subscriptionPlan;
          verified.subscriptionExpiryDate = liveUser!.subscriptionExpiryDate;
        } else {
          verified.plan = 'None';
          User.findByIdAndUpdate(verified.userId, {
            subscriptionPlan: 'None',
            subscriptionStatus: 'expired',
            autoRenew: false
          }).catch(console.error);
        }
      }
    }

    req.user = verified;
    next();
  } catch (err) {
    res.status(403).json({ error: 'Invalid or expired token.' });
  }
};

export const authorizeRoles = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Access denied. Unauthorized role.' });
      return;
    }
    next();
  };
};

export const requirePlan = (...plans: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    // Admins always bypass this check
    if (req.user?.role === 'admin' || req.user?.plan === 'Admin') {
      next();
      return;
    }
    const userPlan = req.user?.plan || 'None';
    if (!plans.includes(userPlan)) {
      res.status(403).json({ error: `Access denied. Requires one of these plans: ${plans.join(', ')}` });
      return;
    }
    next();
  };
};

export const isAdmin = authorizeRoles('admin');
export const isManager = authorizeRoles('admin', 'manager', 'user');
export const isCook = authorizeRoles('admin', 'manager', 'cook');
export const isBilling = authorizeRoles('admin', 'manager', 'billing');
