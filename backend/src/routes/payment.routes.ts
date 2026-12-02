import { Router } from 'express';
import {
  createOrder,
  createSubscription,
  verifyPayment,
  handleRazorpayWebhook,
  getSubscriptionStatus,
  cancelSubscription,
  requestRefund,
  getAdminSubscriptions,
  issueRefund
} from '../controllers/payment.controller';
import { authenticateToken, isAdmin } from '../middleware/auth.middleware';

const router = Router();

// Public webhook endpoint (verified via X-Razorpay-Signature HMAC)
router.post('/webhook', handleRazorpayWebhook);

router.use(authenticateToken); // Protect all authenticated payment routes

router.post('/create-order', createOrder);
router.post('/create-subscription', createSubscription);
router.post('/verify', verifyPayment);
router.get('/subscription-status', getSubscriptionStatus);
router.post('/cancel-subscription', cancelSubscription);
router.post('/request-refund', requestRefund);

// Admin-only refund & subscription management routes
router.get('/admin/subscriptions', isAdmin, getAdminSubscriptions);
router.post('/admin/refund', isAdmin, issueRefund);

export default router;
