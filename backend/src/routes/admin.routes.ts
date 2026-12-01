import { Router } from 'express';
import { authenticateToken, isAdmin, AuthRequest } from '../middleware/auth.middleware';
import { Response } from 'express';
import User from '../models/User';
import MasterSop from '../models/MasterSop';
import Notification from '../models/Notification';
import GlobalSetting from '../models/GlobalSetting';
import { syncLeadRemarks } from './../controllers/googleSheetsSync.controller';

const router = Router();

// Google Sheets Sync
router.post('/sync-sheets', authenticateToken, isAdmin, async (req: AuthRequest, res: Response) => {
  await syncLeadRemarks(req as any, res as any);
});

// Get all users (Admin or Manager)
router.get('/users', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    // Only Admin or Manager can see users
    if (req.user?.role !== 'admin' && req.user?.role !== 'manager') {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    const users = await User.find().select('-otpHash').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching users' });
  }
});

// Update user role
router.put('/users/:id/role', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { role } = req.body;
    const currentUserId = req.user?.userId;
    const currentUserRole = req.user?.role;

    // Only Admin or Manager can change roles
    if (currentUserRole !== 'admin' && currentUserRole !== 'manager') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Safety: Managers cannot promote to Admin
    if (currentUserRole === 'manager' && role === 'admin') {
      return res.status(403).json({ error: 'Managers cannot assign Admin role' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Safety: Cannot change your own role
    if (user._id.toString() === currentUserId) {
      return res.status(400).json({ error: 'Cannot change your own role' });
    }

    user.role = role;
    await user.save();
    res.json({ message: 'Role updated successfully', user });
  } catch (err) {
    res.status(500).json({ error: 'Server error updating role' });
  }
});

// Get global stats (Admin only)
router.get('/stats', authenticateToken, isAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const totalUsers = await User.countDocuments();
    const adminCount = await User.countDocuments({ role: 'admin' });
    const masterSopCount = await MasterSop.countDocuments();
    res.json({
      totalUsers,
      memberCount: totalUsers - adminCount,
      revenue: (totalUsers - adminCount) * 1499, // Estimation
      masterSopCount,
      systemStatus: 'Healthy'
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching stats' });
  }
});

// Push notification to all users (Admin only)
router.post('/push-notification', authenticateToken, isAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { title, message, type } = req.body;
    const users = await User.find({ role: { $ne: 'admin' } }); // Push to non-admins
    
    const notifications = users.map(user => ({
      userId: user._id,
      title,
      message,
      type: type || 'info',
      category: 'admin'
    }));

    await Notification.insertMany(notifications);
    res.json({ message: `Notification pushed to ${users.length} users` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to push notifications' });
  }
});

// Admin-only Razorpay AutoPay Webhook Configuration (never exposed publicly)
router.get('/razorpay-config', authenticateToken, isAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const envSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    const dbSetting = await GlobalSetting.findOne({ key: 'razorpay_config' });
    const dbSecret = ((dbSetting?.value as any)?.webhookSecret || '').trim();
    const activeSecret = envSecret || dbSecret;

    const mask = (s: string) => (s.length <= 4 ? (s ? '••••' : '') : `${'•'.repeat(Math.min(12, s.length - 4))}${s.slice(-4)}`);

    res.json({
      hasWebhookSecret: Boolean(activeSecret),
      maskedWebhookSecret: activeSecret ? mask(activeSecret) : '',
      source: envSecret ? 'env' : dbSecret ? 'admin_panel' : 'none',
      keyMode: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test'
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load Razorpay config' });
  }
});

router.put('/razorpay-config', authenticateToken, isAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const webhookSecret = typeof req.body?.webhookSecret === 'string' ? req.body.webhookSecret.trim() : '';
    if (!webhookSecret) {
      return res.status(400).json({ error: 'Webhook secret cannot be empty' });
    }

    await GlobalSetting.findOneAndUpdate(
      { key: 'razorpay_config' },
      { value: { webhookSecret }, updatedAt: new Date() },
      { upsert: true, new: true }
    );

    const masked = webhookSecret.length <= 4
      ? '••••'
      : `${'•'.repeat(Math.min(12, webhookSecret.length - 4))}${webhookSecret.slice(-4)}`;

    res.json({
      message: 'Razorpay Webhook Secret saved successfully!',
      hasWebhookSecret: true,
      maskedWebhookSecret: masked
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save Razorpay config' });
  }
});

// Get global settings (specifically pricing) - PUBLIC ROUTE (for main website)
router.get('/settings/:key', async (req: Response | any, res: Response) => {
  try {
    if (req.params.key === 'razorpay_config' || req.params.key === 'razorpay_plans') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const setting = await GlobalSetting.findOne({ key: req.params.key });
    if (!setting) {
      return res.status(404).json({ error: 'Setting not found' });
    }

    if (req.params.key === 'pricing' && setting.value) {
      const val = setting.value as any;
      const starter = val.starter || val.basic || { price: 2499, discount: 0 };
      const growth = val.growth || val.pro || { price: 4999, discount: 0 };
      const scale = val.scale || val.elite || { price: 9999, discount: 0 };

      // Return unified response accessible via both naming conventions
      return res.json({
        starter,
        growth,
        scale,
        basic: starter,
        pro: growth,
        elite: scale
      });
    }

    res.json(setting.value);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch global setting' });
  }
});

// Update global settings - ADMIN ONLY
router.put('/settings/:key', authenticateToken, isAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { key } = req.params;
    let { value } = req.body;

    if (key === 'pricing' && value) {
      const computePlan = (p: any, fallback: any) => {
        const src = p || fallback;
        const price = Number(src.price) || 0;
        const discount = Number(src.discount) || 0;
        const finalPrice = src.finalPrice !== undefined && src.finalPrice !== null
          ? Number(src.finalPrice)
          : (discount > 0 ? Math.round(price * (1 - discount / 100)) : price);
        return { price, discount, finalPrice };
      };

      const starter = computePlan(value.starter || value.basic, { price: 2499, discount: 0 });
      const growth = computePlan(value.growth || value.pro, { price: 4999, discount: 0 });
      const scale = computePlan(value.scale || value.elite, { price: 9999, discount: 0 });

      value = {
        starter,
        growth,
        scale,
        basic: starter,
        pro: growth,
        elite: scale
      };
    }

    const setting = await GlobalSetting.findOneAndUpdate(
      { key },
      { value, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    
    res.json({ message: 'Settings updated successfully', setting: setting.value });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update global setting' });
  }
});

export default router;
