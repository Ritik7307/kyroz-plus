import { Router } from 'express';
import {
  createOrder,
  createSubscription,
  verifyPayment,
  handleRazorpayWebhook,
  getSubscriptionStatus,
  cancelSubscription
} from '../controllers/payment.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// Public webhook endpoint (verified via X-Razorpay-Signature HMAC)
router.post('/webhook', handleRazorpayWebhook);

router.use(authenticateToken); // Protect all authenticated payment routes

router.post('/create-order', createOrder);
router.post('/create-subscription', createSubscription);
router.post('/verify', verifyPayment);
router.get('/subscription-status', getSubscriptionStatus);
router.post('/cancel-subscription', cancelSubscription);

export default router;
