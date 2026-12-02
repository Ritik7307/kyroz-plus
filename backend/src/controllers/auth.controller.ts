import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { UAParser } from 'ua-parser-js';
import User from '../models/User';
import Session from '../models/Session';
import { AuthRequest } from '../middleware/auth.middleware';
import { syncMasterSopsForUser } from '../services/sop.service';
import { seedBlueprints } from '../services/blueprintSeeder.service';
import Dish from '../models/Dish';
import { Resend } from 'resend';

const JWT_SECRET = process.env.JWT_SECRET || 'kyroz_super_secret_key_123';

const PLAN_LIMITS = {
  'Starter': 1,
  'Growth': 1,
  'Scale': 4,
  'Admin': 999
};

export const signup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, name, phone, shopName, shopAddress, gstNumber, isAgeConsent18Plus } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    if (!isAgeConsent18Plus) {
      res.status(400).json({ error: 'You must confirm that you are 18 years of age or older to register as per the Digital Personal Data Protection (DPDP) Act.' });
      return;
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(400).json({ error: 'Email is already in use' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      email,
      password: hashedPassword,
      name,
      phone,
      shopName,
      shopAddress,
      gstNumber,
      isAgeConsent18Plus: true,
      role: 'user', // Default role for signups
      subscriptionPlan: 'None'
    });

    await newUser.save();

    // Automatically seed recipes and dishes for new accounts in the background
    setImmediate(async () => {
      try {
        await seedBlueprints(newUser._id);
        await syncMasterSopsForUser(newUser._id as any);
        console.log(`[AUTH] Auto-seeded recipes and SOPs for new user ${newUser.email}`);
      } catch (seedErr) {
        console.error('[AUTH] Auto-seed failed on signup:', seedErr);
      }
    });

    res.status(201).json({ message: 'User created successfully' });
  } catch (error: any) {
    console.error('❌ [AUTH] Signup Error:', error);
    res.status(500).json({ error: 'Server error', details: error.message });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    // Admin Password Bypass
    const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
    const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

    let user;

    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      user = await User.findOne({ email });
      if (!user) {
        user = new User({ email, role: 'admin', subscriptionPlan: 'Admin', name: 'Super Admin' });
        await user.save();
      } else if (user.role !== 'admin') {
        user.role = 'admin';
        user.subscriptionPlan = 'Admin';
        await user.save();
      }
      console.log(`[AUTH] Admin Login: ${email}`);
    } else {
      user = await User.findOne({ email });
      if (!user) {
        res.status(400).json({ error: 'Invalid credentials' });
        return;
      }
      
      if (!user.password) {
        res.status(400).json({ error: 'Invalid credentials. User might be registered without a password.' });
        return;
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        res.status(400).json({ error: 'Invalid credentials' });
        return;
      }
      console.log(`[AUTH] User Login: ${email}`);
    }

    // Check subscription expiry
    if (user.subscriptionPlan !== 'None' && user.subscriptionPlan !== 'Admin') {
      const isExpired = !user.subscriptionExpiryDate || new Date() > new Date(user.subscriptionExpiryDate);
      if (isExpired) {
        console.log(`[AUTH] Subscription expired for ${user.email}. Downgrading to None.`);
        user.subscriptionPlan = 'None';
        await user.save();
      }
    }

    // Sync Master SOPs & ensure dishes/recipes exist in background after response is sent
    setTimeout(async () => {
      try {
        await syncMasterSopsForUser(user._id as any);
        const dishCount = await Dish.countDocuments({ userId: user._id });
        if (dishCount === 0) {
          console.log(`[AUTH] User ${user.email} has 0 dishes. Auto-seeding blueprints...`);
          await seedBlueprints(user._id);
        }
      } catch (err) {
        console.error('BG Sync/Seed failed:', err);
      }
    }, 2000);

    const token = jwt.sign(
      { userId: user._id, role: user.role, plan: user.subscriptionPlan, subscriptionExpiryDate: user.subscriptionExpiryDate },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        plan: user.subscriptionPlan,
        shopName: user.shopName,
        permissions: user.permissions || [],
        subscriptionExpiryDate: user.subscriptionExpiryDate,
        autoRenew: user.autoRenew || false,
        subscriptionStatus: user.subscriptionStatus || 'none',
        razorpaySubscriptionId: user.razorpaySubscriptionId
      }
    });

    // --- Background tasks after response is sent ---
    // Session management (non-blocking)
    setImmediate(async () => {
      try {
        const parser = new UAParser(req.headers['user-agent']);
        const browser = parser.getBrowser();
        const os = parser.getOS();
        const deviceInfo = `${browser.name || 'Unknown Browser'} on ${os.name || 'Unknown OS'}`;
        const ipAddress = req.ip || req.socket?.remoteAddress || 'Unknown IP';

        const newSession = new Session({
          userId: user._id,
          deviceInfo,
          ipAddress,
          lastActive: new Date()
        });
        await newSession.save();

        // Clean up excess sessions
        const activeSessions = await Session.find({ userId: user._id }).sort({ lastActive: 1 });
        const limit = PLAN_LIMITS[user.subscriptionPlan as keyof typeof PLAN_LIMITS] || 1;
        if (activeSessions.length > limit) {
          const excessCount = activeSessions.length - limit;
          const sessionsToDelete = activeSessions.slice(0, excessCount).map(s => s._id);
          await Session.deleteMany({ _id: { $in: sessionsToDelete } });
          console.log(`Removed ${excessCount} old session(s) for user ${user.email} due to device limits.`);
        }
      } catch (err) {
        console.error('BG Session Management failed:', err);
      }
    });
  } catch (error: any) {
    console.error('❌ [AUTH] Login Error:', error);
    res.status(500).json({ error: 'Server error', details: error.message });
  }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    // Requires a custom auth middleware that extracts sessionId
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token) {
      const decoded: any = jwt.verify(token, JWT_SECRET);
      if (decoded.sessionId) {
        await Session.findByIdAndDelete(decoded.sessionId);
      }
    }
    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to logout' });
  }
};

export const getProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const user = await User.findById(req.user.userId).select('-otpHash -password -premiumPasswordHash');
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Auto-downgrade expired plans on profile fetch so UI immediately pauses
    if (user.subscriptionPlan !== 'None' && user.subscriptionPlan !== 'Admin') {
      const isExpired = !user.subscriptionExpiryDate || new Date() > new Date(user.subscriptionExpiryDate);
      if (isExpired) {
        user.subscriptionPlan = 'None';
        await user.save();
      }
    }

    const userData = user.toObject();
    // Add boolean indicating if owner has set a premium password
    const userWithMeta = await User.findById(req.user.userId).select('premiumPasswordHash');
    userData.hasPremiumPassword = !!userWithMeta?.premiumPasswordHash;

    res.status(200).json(userData);
  } catch (error) {
    res.status(500).json({ error: 'Server error fetching profile' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, phone, shopName, shopAddress, gstNumber, gstPercentage, paymentQrCode, selectedSopCategory } = req.body;

    const user = await User.findById(req.user?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (shopName) user.shopName = shopName;
    if (shopAddress) user.shopAddress = shopAddress;
    if (gstNumber) user.gstNumber = gstNumber;
    if (gstPercentage !== undefined) user.gstPercentage = gstPercentage;
    if (paymentQrCode !== undefined) user.paymentQrCode = paymentQrCode;
    if (selectedSopCategory !== undefined) user.selectedSopCategory = selectedSopCategory;

    await user.save();
    res.status(200).json({ message: 'Profile updated successfully', user });
  } catch (error) {
    res.status(500).json({ error: 'Server error updating profile' });
  }
};

export const requestPasswordReset = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    const user = await User.findOne({ email });
    if (!user) {
      // Return 200 to prevent email enumeration
      res.status(200).json({ message: 'If that email is registered, a reset code has been sent.' });
      return;
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins

    user.otpHash = otpHash;
    user.otpExpiresAt = otpExpiresAt;
    await user.save();

    const resend = new Resend(process.env.RESEND_API_KEY);
    const emailRes = await resend.emails.send({
      from: 'KYROZ-PLUS <onboarding@resend.dev>', // Adjust if domain is verified
      to: email,
      subject: 'Password Reset OTP',
      html: `<p>Your password reset code is: <strong>${otp}</strong></p><p>This code will expire in 15 minutes.</p>`
    });
    
    console.log('OTP Email Sent:', emailRes);
    res.status(200).json({ message: 'If that email is registered, a reset code has been sent.' });
  } catch (error: any) {
    console.error('Error requesting password reset:', error);
    res.status(500).json({ error: 'Server error requesting password reset' });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      res.status(400).json({ error: 'Email, OTP, and new password are required' });
      return;
    }

    const user = await User.findOne({ email });
    if (!user || !user.otpHash || !user.otpExpiresAt) {
      res.status(400).json({ error: 'Invalid or expired OTP' });
      return;
    }

    if (new Date() > user.otpExpiresAt) {
      res.status(400).json({ error: 'OTP has expired' });
      return;
    }

    const isMatch = await bcrypt.compare(otp, user.otpHash);
    if (!isMatch) {
      res.status(400).json({ error: 'Invalid OTP' });
      return;
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    await user.save();

    res.status(200).json({ message: 'Password has been reset successfully' });
  } catch (error: any) {
    console.error('Error resetting password:', error);
    res.status(500).json({ error: 'Server error resetting password' });
  }
};

// --- SCALE PLAN OWNER PREMIUM SECURITY ---
export const setPremiumPassword = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const { password } = req.body;

    if (!password || String(password).trim().length < 4) {
      res.status(400).json({ error: 'Premium security password must be at least 4 characters long' });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Only actual owner (not staff/sub-account) on Scale / Elite / Admin can set this
    const plan = user.subscriptionPlan;
    if ((plan !== 'Scale' && plan !== 'Elite' && plan !== 'Admin') || user.ownerId) {
      res.status(403).json({ error: 'Premium security password is only available to primary restaurant owners on the Scale plan.' });
      return;
    }

    const hash = await bcrypt.hash(String(password).trim(), 10);
    user.premiumPasswordHash = hash;
    await user.save();

    res.status(200).json({ message: 'Premium owner password configured successfully' });
  } catch (error: any) {
    console.error('Error setting premium password:', error);
    res.status(500).json({ error: 'Server error setting premium password' });
  }
};

export const verifyPremiumPassword = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const { password } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Must be primary owner (no ownerId)
    if (user.ownerId) {
      res.status(403).json({ error: 'Access restricted to primary owner only.' });
      return;
    }

    if (!user.premiumPasswordHash) {
      // No premium password set yet, grant access
      res.status(200).json({ verified: true, needsSetup: true });
      return;
    }

    const isMatch = await bcrypt.compare(String(password || '').trim(), user.premiumPasswordHash);
    if (!isMatch) {
      res.status(401).json({ error: 'Incorrect Premium security password' });
      return;
    }

    res.status(200).json({ verified: true, message: 'Premium access unlocked' });
  } catch (error: any) {
    console.error('Error verifying premium password:', error);
    res.status(500).json({ error: 'Server error verifying premium password' });
  }
};

// --- DPDP ACT 2023: RIGHT TO ERASURE (DIRECT ACCOUNT & DATA DELETION) ---
export const deleteMyAccount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const { confirmationText } = req.body || {};

    if (String(confirmationText || '').trim().toUpperCase() !== 'DELETE') {
      res.status(400).json({ error: 'Please type DELETE to confirm permanent data erasure.' });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ error: 'User account not found' });
      return;
    }

    if (user.role === 'admin') {
      res.status(403).json({ error: 'Platform administrator accounts cannot be self-deleted.' });
      return;
    }

    // Cancel any active Razorpay AutoPay subscription immediately so user is never charged again
    if (user.razorpaySubscriptionId && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      try {
        const Razorpay = require('razorpay');
        const rzp = new Razorpay({
          key_id: process.env.RAZORPAY_KEY_ID,
          key_secret: process.env.RAZORPAY_KEY_SECRET
        });
        await rzp.subscriptions.cancel(user.razorpaySubscriptionId, false);
      } catch (rzpErr) {
        console.warn('[DPDP DELETE] Razorpay subscription already ended or skipped:', rzpErr);
      }
    }

    // Collect primary account + any child staff / branch location accounts owned by this user
    const childAccounts = await User.find({ ownerId: user._id }).select('_id phone').lean();
    const userIds = [user._id, ...childAccounts.map((c: any) => c._id)];
    const userIdStrings = userIds.map((id) => id.toString());

    const phonesToClean = new Set<string>();
    if (user.phone) phonesToClean.add(user.phone);
    childAccounts.forEach((c: any) => {
      if (c.phone) phonesToClean.add(c.phone);
    });

    // Dynamically purge all user-scoped MongoDB collections
    const userScopedModels = [
      'Session',
      'Notification',
      'Customer',
      'Dish',
      'MenuItem',
      'Inventory',
      'InventoryTransaction',
      'Kot',
      'Order',
      'SalesTransaction',
      'CostHistory',
      'Packaging',
      'PortionMaster',
      'Premix',
      'PreparationBatch',
      'PreparationMaster',
      'PurchaseEntry',
      'RawMaterial',
      'Recipe',
      'SemiFinishedGood',
      'Sop',
      'SopChunk',
      'SopPacketStock',
      'Supplier',
      'Wastage',
      'WasteRecord',
      'MarketingSettings',
      'Subscription'
    ];

    await Promise.allSettled(
      userScopedModels.map(async (modelName) => {
        const Model = require(`../models/${modelName}`).default;
        if (Model) {
          await Model.deleteMany({ userId: { $in: userIds } });
        }
      })
    );

    // Clean any queued sync items tied to userIds
    try {
      const SyncQueue = require('../models/SyncQueue').default;
      await SyncQueue.deleteMany({ 'payload.userId': { $in: userIdStrings } });
    } catch (syncErr) {
      console.warn('[DPDP DELETE] SyncQueue cleanup skipped:', syncErr);
    }

    // Clean phone-keyed messaging / reminder collections
    if (phonesToClean.size > 0) {
      const phoneList = Array.from(phonesToClean);
      try {
        const WhatsappConversation = require('../models/WhatsappConversation').default;
        const WhatsappMessage = require('../models/WhatsappMessage').default;
        const convs = await WhatsappConversation.find({ phone: { $in: phoneList } }).select('_id').lean();
        const convIds = convs.map((c: any) => c._id);
        if (convIds.length > 0) {
          await WhatsappMessage.deleteMany({ conversationId: { $in: convIds } });
        }
        await WhatsappConversation.deleteMany({ phone: { $in: phoneList } });
      } catch (waErr) {
        console.warn('[DPDP DELETE] WhatsApp cleanup skipped:', waErr);
      }

      const phoneModels = ['PurchaseReminder', 'OnboardingReminder', 'PendingReport', 'LeadRemark', 'WhatsAppOptOut'];
      await Promise.allSettled(
        phoneModels.map(async (modelName) => {
          const Model = require(`../models/${modelName}`).default;
          if (Model) {
            await Model.deleteMany({ phone: { $in: phoneList } });
          }
        })
      );
    }

    // Delete child accounts and the primary user record
    await User.deleteMany({ ownerId: user._id });
    await User.findByIdAndDelete(user._id);

    console.log(`[DPDP DELETE] Permanently erased all DB data for user ${user.email} (${user._id})`);
    res.status(200).json({
      message: 'Your account and all associated personal and restaurant data have been permanently deleted from our database.'
    });
  } catch (error: any) {
    console.error('Error deleting account & user data:', error);
    res.status(500).json({ error: 'Failed to delete user data. Please contact support.' });
  }
};
