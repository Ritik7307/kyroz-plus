import { Request, Response } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import jwt from 'jsonwebtoken';
import { AuthRequest } from '../middleware/auth.middleware';
import User, { IUser } from '../models/User';
import PurchaseReminder from '../models/PurchaseReminder';
import Subscription from '../models/Subscription';
import Notification from '../models/Notification';
import GlobalSetting from '../models/GlobalSetting';
import { sendWhatsAppMessage } from './whatsappWebhook.controller';

const JWT_SECRET = process.env.JWT_SECRET || 'kyroz_super_secret_key_123';

type PlanType = 'Starter' | 'Growth' | 'Scale';

const DEFAULT_PLAN_PRICES_INR: Record<PlanType, number> = {
  Starter: 2499,
  Growth: 4999,
  Scale: 9999
};

const VALID_PLANS: PlanType[] = ['Starter', 'Growth', 'Scale'];

// Initialize Razorpay
let razorpay: Razorpay | null = null;
try {
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });
  }
} catch (error) {
  console.warn('Razorpay keys missing or invalid in .env. Payment features will fail.');
}

function isValidPlan(plan: any): plan is PlanType {
  return VALID_PLANS.includes(plan);
}

async function getPlanPriceInInr(plan: PlanType): Promise<number> {
  let priceInInr = DEFAULT_PLAN_PRICES_INR[plan];

  try {
    const pricingSetting = await GlobalSetting.findOne({ key: 'pricing' });
    if (pricingSetting && pricingSetting.value) {
      const val = pricingSetting.value as any;
      let planObj: any;
      if (plan === 'Starter') planObj = val.starter || val.basic;
      else if (plan === 'Growth') planObj = val.growth || val.pro;
      else if (plan === 'Scale') planObj = val.scale || val.elite;

      if (planObj && planObj.price) {
        if (planObj.finalPrice !== undefined && planObj.finalPrice !== null) {
          priceInInr = Math.round(Number(planObj.finalPrice));
        } else {
          const discount = Number(planObj.discount) || 0;
          priceInInr = discount > 0
            ? Math.round(Number(planObj.price) * (1 - discount / 100))
            : Math.round(Number(planObj.price));
        }
      }
    }
  } catch (priceErr) {
    console.error('Error fetching dynamic pricing:', priceErr);
  }

  return priceInInr;
}

async function getOrCreateRazorpayPlan(
  plan: PlanType,
  amountInInr: number,
  forceRefresh = false
): Promise<string> {
  if (!razorpay) {
    throw new Error('Razorpay is not configured on the server.');
  }

  const amountInPaise = amountInInr * 100;
  const keyMode = process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test';
  const cacheKey = `${keyMode}_${plan}_${amountInPaise}`;

  const existingSetting = await GlobalSetting.findOne({ key: 'razorpay_plans' });
  const planMap: Record<string, string> = (existingSetting?.value as Record<string, string>) || {};

  if (!forceRefresh && planMap[cacheKey]) {
    return planMap[cacheKey];
  }

  const displayName = plan === 'Growth' ? 'Premium' : plan;

  // Reuse an existing matching monthly INR plan on Razorpay before creating a duplicate
  if (!forceRefresh) {
    try {
      const existingPlans = await razorpay.plans.all({ count: 100 });
      const expectedName = `KYROZ-PLUS ${displayName}`.toUpperCase();
      const matched = existingPlans?.items?.find((p: any) =>
        p.period === 'monthly' &&
        p.interval === 1 &&
        p.item?.currency === 'INR' &&
        Number(p.item?.amount) === amountInPaise &&
        (p.item?.name || '').toUpperCase().includes(expectedName)
      );
      if (matched?.id) {
        planMap[cacheKey] = matched.id;
        await GlobalSetting.findOneAndUpdate(
          { key: 'razorpay_plans' },
          { value: planMap, updatedAt: new Date() },
          { upsert: true, new: true }
        );
        return matched.id;
      }
    } catch (listErr) {
      console.warn('[PAYMENT] Could not list existing Razorpay plans, creating new plan:', listErr);
    }
  }

  const createdPlan = await razorpay.plans.create({
    period: 'monthly',
    interval: 1,
    item: {
      name: `KYROZ-PLUS ${displayName} Monthly`,
      amount: amountInPaise,
      currency: 'INR',
      description: `Monthly AutoPay subscription for KYROZ-PLUS ${displayName} plan`
    },
    notes: {
      plan,
      amountInInr,
      mode: keyMode
    }
  });

  planMap[cacheKey] = createdPlan.id;
  await GlobalSetting.findOneAndUpdate(
    { key: 'razorpay_plans' },
    { value: planMap, updatedAt: new Date() },
    { upsert: true, new: true }
  );

  return createdPlan.id;
}

interface ActivateSubscriptionParams {
  user: IUser;
  plan: PlanType;
  paymentId?: string;
  orderId?: string;
  subscriptionId?: string;
  planId?: string;
  isAutoPay: boolean;
  amountInInr?: number;
  currentStart?: number | null;
  currentEnd?: number | null;
  nextChargeAt?: number | null;
  paidCount?: number;
  totalCount?: number;
  shortUrl?: string;
  isRenewal?: boolean;
}

async function activateUserSubscription(params: ActivateSubscriptionParams): Promise<{ alreadyProcessed: boolean }> {
  const {
    user,
    plan,
    paymentId,
    orderId,
    subscriptionId,
    planId,
    isAutoPay,
    amountInInr,
    currentStart,
    currentEnd,
    nextChargeAt,
    paidCount,
    totalCount,
    shortUrl,
    isRenewal = false
  } = params;

  const lookupSubId = subscriptionId || orderId || paymentId || `sub_${Date.now()}`;

  // Idempotency guard: if this paymentId was already processed, avoid double-extending or duplicate messages
  if (paymentId) {
    const existingWithPayment = await Subscription.findOne({
      $or: [
        { razorpayPaymentId: paymentId, status: 'active' },
        { processedPaymentIds: paymentId }
      ]
    });
    if (existingWithPayment) {
      return { alreadyProcessed: true };
    }
  }

  // If upgrading/switching to a new AutoPay subscription, cancel the previous active one so user isn't double-billed
  if (
    isAutoPay &&
    subscriptionId &&
    user.razorpaySubscriptionId &&
    user.razorpaySubscriptionId !== subscriptionId &&
    razorpay
  ) {
    try {
      await razorpay.subscriptions.cancel(user.razorpaySubscriptionId, false);
      await Subscription.updateMany(
        { razorpaySubscriptionId: user.razorpaySubscriptionId, status: { $in: ['created', 'authenticated', 'active'] } },
        { $set: { status: 'cancelled' } }
      );
      console.log(`[PAYMENT] Cancelled previous subscription ${user.razorpaySubscriptionId} upon plan switch`);
    } catch (cancelErr) {
      console.warn('[PAYMENT] Could not cancel previous Razorpay subscription (may already be ended):', cancelErr);
    }
  }

  const now = new Date();
  const startDate = currentStart ? new Date(currentStart * 1000) : now;
  let newExpiryDate: Date;

  if (isAutoPay && currentEnd) {
    // Add 12-hour settlement buffer beyond Razorpay cycle end while AutoPay debit processes
    newExpiryDate = new Date(currentEnd * 1000 + 12 * 60 * 60 * 1000);
  } else if (
    !isAutoPay &&
    user.subscriptionExpiryDate &&
    new Date(user.subscriptionExpiryDate) > now &&
    user.subscriptionPlan === plan
  ) {
    newExpiryDate = new Date(new Date(user.subscriptionExpiryDate).getTime() + 30 * 24 * 60 * 60 * 1000);
  } else {
    newExpiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  }

  user.subscriptionPlan = plan;
  user.subscriptionExpiryDate = newExpiryDate;
  user.subscriptionStatus = 'active';
  user.autoRenew = isAutoPay;
  if (isAutoPay && subscriptionId) {
    user.razorpaySubscriptionId = subscriptionId;
    if (planId) user.razorpayPlanId = planId;
  } else if (!isAutoPay) {
    // Switching to one-time manual mode shouldn't claim autoRenew
    user.autoRenew = false;
  }
  await user.save();

  // Record / update Subscription audit entry
  try {
    const updateDoc: any = {
      userId: user._id,
      razorpaySubscriptionId: lookupSubId,
      plan,
      billingMode: isAutoPay ? 'autopay' : 'one_time',
      status: 'active',
      startDate,
      endDate: newExpiryDate
    };
    if (planId) updateDoc.razorpayPlanId = planId;
    if (paymentId) updateDoc.razorpayPaymentId = paymentId;
    if (orderId) updateDoc.razorpayOrderId = orderId;
    if (amountInInr !== undefined) updateDoc.amount = amountInInr;
    if (paidCount !== undefined) updateDoc.paidCount = paidCount;
    if (totalCount !== undefined) updateDoc.totalCount = totalCount;
    if (nextChargeAt) updateDoc.nextChargeAt = new Date(nextChargeAt * 1000);
    if (shortUrl) updateDoc.shortUrl = shortUrl;

    const updateQuery: any = { $set: updateDoc };
    if (paymentId) {
      updateQuery.$addToSet = { processedPaymentIds: paymentId };
    }

    await Subscription.findOneAndUpdate(
      { razorpaySubscriptionId: lookupSubId },
      updateQuery,
      { upsert: true, new: true }
    );
  } catch (subErr) {
    console.error('Error logging subscription history:', subErr);
  }

  const expiryFormatted = newExpiryDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const renewalLabel = isAutoPay
    ? (isRenewal ? 'AutoPay Renewed! 🎉' : 'Monthly AutoPay Activated! 🎉')
    : 'Subscription Activated! 🎉';

  const confirmationMsg = isAutoPay && isRenewal
    ? `Your ${plan} Plan AutoPay renewal succeeded! Valid until ${expiryFormatted}.`
    : `Your ${plan} Plan${isAutoPay ? ' (Monthly AutoPay)' : ''} is now active until ${expiryFormatted}. All features are unlocked.`;

  try {
    await Notification.create({
      userId: user._id,
      title: renewalLabel,
      message: confirmationMsg,
      type: 'success',
      category: 'subscription'
    });
  } catch (notifErr) {
    console.error('Error creating in-app notification:', notifErr);
  }

  if (user.phone) {
    try {
      const waText = isAutoPay && isRenewal
        ? `Dear ${user.shopName || user.name || 'Restaurant Owner'},\n\n✅ Your monthly AutoPay for KYROZ+ *${plan} Plan* has been processed successfully!\n\nYour subscription continues uninterrupted until *${expiryFormatted}*.\n\n— The KYROZ+ Team`
        : `Dear ${user.shopName || user.name || 'Restaurant Owner'},\n\n🎉 Thank you for upgrading to the KYROZ+ *${plan} Plan*${isAutoPay ? ' with Monthly AutoPay' : ''}!\n\nYour subscription is now ACTIVE and valid until *${expiryFormatted}*.\n\nEnjoy complete access to your operational SOPs, AI Kitchen Consultant, Costing Masters, and POS tools.\n\nNeed assistance? Reply to this message or visit your dashboard at https://kyrozplus.com/dashboard\n\n— The KYROZ+ Team`;
      await sendWhatsAppMessage(user.phone, waText);
      console.log(`[PAYMENT] WhatsApp confirmation sent to ${user.phone}`);
    } catch (waErr) {
      console.error('[PAYMENT] Error sending WhatsApp purchase confirmation:', waErr);
    }

    try {
      await PurchaseReminder.updateMany(
        { phone: user.phone, status: 'PENDING' },
        { $set: { status: 'PURCHASED' } }
      );
    } catch (reminderErr) {
      console.error('Error updating purchase reminder status:', reminderErr);
    }
  }

  return { alreadyProcessed: false };
}

// One-Time Order Creation (kept for one-time checkout option)
export const createOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { plan } = req.body;

    if (!razorpay) {
      res.status(500).json({ error: 'Razorpay is not configured on the server.' });
      return;
    }

    if (!isValidPlan(plan)) {
      res.status(400).json({ error: 'Invalid plan selected' });
      return;
    }

    const priceInInr = await getPlanPriceInInr(plan);
    const amount = priceInInr * 100;

    const options = {
      amount,
      currency: 'INR',
      receipt: `receipt_order_${Date.now()}`,
      notes: {
        userId: req.user?.userId || '',
        plan
      }
    };

    const order = await razorpay.orders.create(options);
    res.status(200).json({
      order,
      keyId: process.env.RAZORPAY_KEY_ID || '',
      amountInInr: priceInInr,
      plan
    });
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ error: 'Failed to create payment order' });
  }
};

// Monthly Recurring Subscription Creation (AutoPay via UPI AutoPay / Card / eMandate)
export const createSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { plan } = req.body;

    if (!razorpay) {
      res.status(500).json({ error: 'Razorpay is not configured on the server.' });
      return;
    }

    if (!isValidPlan(plan)) {
      res.status(400).json({ error: 'Invalid plan selected' });
      return;
    }

    const user = await User.findById(req.user?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const priceInInr = await getPlanPriceInInr(plan);
    let razorpayPlanId = await getOrCreateRazorpayPlan(plan, priceInInr);

    const createSubPayload = (planId: string) => ({
      plan_id: planId,
      total_count: 120, // 10 years of monthly billing cycles
      quantity: 1,
      customer_notify: 1 as const,
      notes: {
        userId: user._id.toString(),
        plan,
        email: user.email || '',
        source: 'kyroz_plus_web'
      }
    });

    let subscription;
    try {
      subscription = await razorpay.subscriptions.create(createSubPayload(razorpayPlanId));
    } catch (subCreateErr: any) {
      // If cached plan_id is stale/missing on Razorpay, force refresh plan once and retry
      console.warn('[PAYMENT] Retrying subscription creation with fresh Razorpay plan:', subCreateErr?.error?.description || subCreateErr?.message);
      razorpayPlanId = await getOrCreateRazorpayPlan(plan, priceInInr, true);
      subscription = await razorpay.subscriptions.create(createSubPayload(razorpayPlanId));
    }

    // Store initial pending subscription record for traceability
    try {
      await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: subscription.id },
        {
          $set: {
            userId: user._id,
            razorpaySubscriptionId: subscription.id,
            razorpayPlanId,
            plan,
            billingMode: 'autopay',
            amount: priceInInr,
            currency: 'INR',
            status: 'created',
            totalCount: subscription.total_count || 120,
            paidCount: subscription.paid_count || 0,
            startDate: new Date(),
            endDate: new Date(),
            shortUrl: subscription.short_url
          }
        },
        { upsert: true, new: true }
      );
    } catch (dbErr) {
      console.error('Error recording pending subscription:', dbErr);
    }

    res.status(200).json({
      subscription,
      keyId: process.env.RAZORPAY_KEY_ID || '',
      amountInInr: priceInInr,
      plan
    });
  } catch (error: any) {
    console.error('Error creating Razorpay subscription:', error);
    const errMsg = error?.error?.description || error?.message || 'Failed to create recurring subscription';
    res.status(500).json({ error: errMsg });
  }
};

// Verify Payment (supports both Subscription AutoPay and One-Time Order)
export const verifyPayment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const {
      razorpay_order_id,
      razorpay_subscription_id,
      razorpay_payment_id,
      razorpay_signature,
      plan
    } = req.body;

    if (!process.env.RAZORPAY_KEY_SECRET) {
      res.status(500).json({ error: 'Razorpay secret is not configured' });
      return;
    }

    if (!isValidPlan(plan)) {
      res.status(400).json({ error: 'Invalid plan selected' });
      return;
    }

    if (!razorpay_payment_id || !razorpay_signature || (!razorpay_order_id && !razorpay_subscription_id)) {
      res.status(400).json({ error: 'Incomplete payment verification payload' });
      return;
    }

    // Razorpay uses `order_id|payment_id` for orders and `payment_id|subscription_id` for subscriptions
    const signaturePayload = razorpay_subscription_id
      ? `${razorpay_payment_id}|${razorpay_subscription_id}`
      : `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(signaturePayload)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      res.status(400).json({ error: 'Invalid payment signature' });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Prevent payment replay across different user accounts
    const paymentClaimedByOther = await Subscription.findOne({
      $or: [{ razorpayPaymentId: razorpay_payment_id }, { processedPaymentIds: razorpay_payment_id }],
      userId: { $ne: user._id }
    });
    if (paymentClaimedByOther) {
      res.status(403).json({ error: 'Payment already associated with another account' });
      return;
    }

    if (razorpay_subscription_id) {
      if (!razorpay) {
        res.status(500).json({ error: 'Razorpay is not configured on the server.' });
        return;
      }

      const subDetails: any = await razorpay.subscriptions.fetch(razorpay_subscription_id);
      if (!subDetails || !subDetails.id) {
        res.status(400).json({ error: 'Unable to verify subscription with Razorpay' });
        return;
      }

      const dbSub = await Subscription.findOne({ razorpaySubscriptionId: razorpay_subscription_id });
      const ownerId = subDetails.notes?.userId || dbSub?.userId?.toString();
      if (ownerId && ownerId !== user._id.toString()) {
        res.status(403).json({ error: 'Subscription does not belong to the authenticated user' });
        return;
      }

      if (!['authenticated', 'active'].includes(subDetails.status)) {
        res.status(400).json({ error: `Subscription payment is not active yet (status: ${subDetails.status})` });
        return;
      }

      // Derive plan strictly from server/Razorpay metadata rather than trusting client body
      const verifiedPlan: PlanType = isValidPlan(subDetails.notes?.plan)
        ? subDetails.notes.plan
        : (dbSub && isValidPlan(dbSub.plan) ? dbSub.plan : plan);
      const priceInInr = await getPlanPriceInInr(verifiedPlan);

      await activateUserSubscription({
        user,
        plan: verifiedPlan,
        paymentId: razorpay_payment_id,
        subscriptionId: razorpay_subscription_id,
        planId: subDetails?.plan_id,
        isAutoPay: true,
        amountInInr: priceInInr,
        currentStart: subDetails?.current_start,
        currentEnd: subDetails?.current_end,
        nextChargeAt: subDetails?.charge_at,
        paidCount: subDetails?.paid_count,
        totalCount: subDetails?.total_count,
        shortUrl: subDetails?.short_url,
        isRenewal: false
      });
    } else {
      if (!razorpay) {
        res.status(500).json({ error: 'Razorpay is not configured on the server.' });
        return;
      }

      const orderDetails: any = await razorpay.orders.fetch(razorpay_order_id);
      if (!orderDetails || !orderDetails.id) {
        res.status(400).json({ error: 'Unable to verify order with Razorpay' });
        return;
      }

      if (orderDetails.notes?.userId && orderDetails.notes.userId !== user._id.toString()) {
        res.status(403).json({ error: 'Order does not belong to the authenticated user' });
        return;
      }

      if (orderDetails.status !== 'paid') {
        res.status(400).json({ error: 'Order payment is not completed' });
        return;
      }

      // Derive plan strictly from Razorpay order notes so client cannot tamper with plan
      const verifiedPlan: PlanType = isValidPlan(orderDetails.notes?.plan)
        ? orderDetails.notes.plan
        : plan;
      const expectedInr = await getPlanPriceInInr(verifiedPlan);
      if (Number(orderDetails.amount_paid || orderDetails.amount || 0) < expectedInr * 100) {
        res.status(400).json({ error: 'Paid amount does not match selected plan price' });
        return;
      }

      await activateUserSubscription({
        user,
        plan: verifiedPlan,
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
        isAutoPay: false,
        amountInInr: Math.round(Number(orderDetails.amount) / 100),
        isRenewal: false
      });
    }

    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
        plan: user.subscriptionPlan,
        sessionId: req.user?.sessionId,
        subscriptionExpiryDate: user.subscriptionExpiryDate
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: razorpay_subscription_id
        ? 'Monthly AutoPay subscription activated!'
        : 'Payment successful, plan upgraded!',
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        plan: user.subscriptionPlan,
        subscriptionPlan: user.subscriptionPlan,
        subscriptionExpiryDate: user.subscriptionExpiryDate,
        autoRenew: user.autoRenew || false,
        subscriptionStatus: user.subscriptionStatus || 'active',
        razorpaySubscriptionId: user.razorpaySubscriptionId
      }
    });
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ error: 'Failed to verify payment' });
  }
};

// Razorpay Webhook for Automatic Month-End Recurring Charges & Lifecycle Events
export const handleRazorpayWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    let webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    if (!webhookSecret) {
      const configSetting = await GlobalSetting.findOne({ key: 'razorpay_config' });
      webhookSecret = ((configSetting?.value as any)?.webhookSecret || '').trim();
    }

    if (!webhookSecret) {
      console.error('[WEBHOOK] RAZORPAY_WEBHOOK_SECRET is not set in environment or Admin Settings');
      res.status(500).json({ error: 'Webhook secret not configured' });
      return;
    }

    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    if (!signature) {
      res.status(400).json({ error: 'Missing X-Razorpay-Signature header' });
      return;
    }

    const rawBody: string = (req as any).rawBody || JSON.stringify(req.body);
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuffer = Buffer.from(signature, 'utf8');
    const expBuffer = Buffer.from(expectedSignature, 'utf8');
    if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
      console.warn('[WEBHOOK] Invalid Razorpay webhook signature');
      res.status(400).json({ error: 'Invalid webhook signature' });
      return;
    }

    const event = req.body;
    const eventName: string = event?.event || '';
    const subEntity = event?.payload?.subscription?.entity;
    const payEntity = event?.payload?.payment?.entity;
    const refundEntity = event?.payload?.refund?.entity;

    console.log(`[WEBHOOK] Received Razorpay event: ${eventName} | subId: ${subEntity?.id || 'N/A'} | refundId: ${refundEntity?.id || 'N/A'}`);

    // Handle Refund Webhook Events (`refund.created`, `refund.processed`, `refund.failed`)
    if (eventName.startsWith('refund.') && refundEntity?.payment_id) {
      const subDoc = await Subscription.findOne({
        $or: [
          { razorpayPaymentId: refundEntity.payment_id },
          { processedPaymentIds: refundEntity.payment_id }
        ]
      });

      if (subDoc) {
        const mappedRefundStatus =
          eventName === 'refund.processed'
            ? 'processed'
            : eventName === 'refund.failed'
              ? 'failed'
              : 'requested';

        subDoc.refundId = refundEntity.id;
        subDoc.refundStatus = mappedRefundStatus;
        if (refundEntity.amount) {
          subDoc.refundAmount = Math.round(Number(refundEntity.amount) / 100);
        }
        if (mappedRefundStatus === 'processed') {
          subDoc.refundedAt = new Date();
          subDoc.status = 'cancelled';
          await User.findByIdAndUpdate(subDoc.userId, {
            subscriptionPlan: 'None',
            autoRenew: false,
            subscriptionStatus: 'cancelled'
          });
        }
        await subDoc.save();
      }

      res.status(200).json({ status: 'ok' });
      return;
    }

    if (!subEntity || !subEntity.id) {
      res.status(200).json({ status: 'ignored', reason: 'No subscription entity' });
      return;
    }

    // Locate user via notes.userId or razorpaySubscriptionId or Subscription collection
    let user: IUser | null = null;
    if (subEntity.notes?.userId) {
      user = await User.findById(subEntity.notes.userId);
    }
    if (!user) {
      user = await User.findOne({ razorpaySubscriptionId: subEntity.id });
    }
    const existingSub = await Subscription.findOne({ razorpaySubscriptionId: subEntity.id });
    if (!user && existingSub) {
      user = await User.findById(existingSub.userId);
    }

    if (!user) {
      console.warn(`[WEBHOOK] No matching user found for subscription ${subEntity.id}`);
      res.status(200).json({ status: 'ok', warning: 'User not found' });
      return;
    }

    const resolvedPlan: PlanType = isValidPlan(subEntity.notes?.plan)
      ? subEntity.notes.plan
      : (existingSub && isValidPlan(existingSub.plan) ? existingSub.plan : 'Starter');

    if (eventName === 'subscription.authenticated') {
      user.razorpaySubscriptionId = subEntity.id;
      user.razorpayPlanId = subEntity.plan_id;
      user.subscriptionStatus = 'authenticated';
      user.autoRenew = true;
      await user.save();

      await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: subEntity.id },
        {
          $set: {
            status: 'authenticated',
            nextChargeAt: subEntity.charge_at ? new Date(subEntity.charge_at * 1000) : undefined
          }
        }
      );
    } else if (eventName === 'subscription.activated' || eventName === 'subscription.charged') {
      const paidCount = Number(subEntity.paid_count || 0);
      const isRenewal = eventName === 'subscription.charged' && paidCount > 1;
      const amountInInr = payEntity?.amount ? Math.round(Number(payEntity.amount) / 100) : undefined;

      await activateUserSubscription({
        user,
        plan: resolvedPlan,
        paymentId: payEntity?.id,
        subscriptionId: subEntity.id,
        planId: subEntity.plan_id,
        isAutoPay: true,
        amountInInr,
        currentStart: subEntity.current_start,
        currentEnd: subEntity.current_end,
        nextChargeAt: subEntity.charge_at,
        paidCount,
        totalCount: subEntity.total_count,
        shortUrl: subEntity.short_url,
        isRenewal
      });
    } else if (eventName === 'subscription.pending') {
      user.subscriptionStatus = 'pending';
      await user.save();

      await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: subEntity.id },
        { $set: { status: 'pending' } }
      );

      await Notification.create({
        userId: user._id,
        title: 'AutoPay Payment Pending',
        message: `Your monthly AutoPay charge for ${resolvedPlan} Plan is pending. Razorpay will retry automatically — please ensure your UPI/Card mandate is funded.`,
        type: 'warning',
        category: 'subscription'
      }).catch(console.error);
    } else if (eventName === 'subscription.halted') {
      user.subscriptionStatus = 'halted';
      user.autoRenew = false;
      user.subscriptionPlan = 'None';
      await user.save();

      await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: subEntity.id },
        { $set: { status: 'halted' } }
      );

      await Notification.create({
        userId: user._id,
        title: 'AutoPay Halted — Action Required',
        message: `Your monthly AutoPay for ${resolvedPlan} Plan failed after retries. Please re-subscribe in Membership to restore access.`,
        type: 'error',
        category: 'subscription'
      }).catch(console.error);

      if (user.phone) {
        sendWhatsAppMessage(
          user.phone,
          `Dear ${user.shopName || user.name || 'Restaurant Owner'},\n\n⚠️ Your KYROZ+ *${resolvedPlan} Plan* AutoPay renewal could not be completed after multiple retries and your plan has been paused.\n\nPlease visit https://kyrozplus.com/dashboard/membership to reactivate your subscription.\n\n— The KYROZ+ Team`
        ).catch(console.error);
      }
    } else if (
      eventName === 'subscription.cancelled' ||
      eventName === 'subscription.completed' ||
      eventName === 'subscription.expired'
    ) {
      const mappedStatus = eventName.replace('subscription.', '') as 'cancelled' | 'completed' | 'expired';
      user.subscriptionStatus = mappedStatus;
      user.autoRenew = false;
      if (mappedStatus === 'expired') {
        user.subscriptionPlan = 'None';
      }
      await user.save();

      await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: subEntity.id },
        { $set: { status: mappedStatus } }
      );
    }

    res.status(200).json({ status: 'ok' });
  } catch (error) {
    console.error('[WEBHOOK] Error handling Razorpay webhook:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
};

// Get Live Subscription & AutoPay Status (with Razorpay API sync)
export const getSubscriptionStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.userId).select(
      'subscriptionPlan subscriptionExpiryDate razorpaySubscriptionId razorpayPlanId subscriptionStatus autoRenew'
    );
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    let subRecord = user.razorpaySubscriptionId
      ? await Subscription.findOne({ razorpaySubscriptionId: user.razorpaySubscriptionId }).sort({ createdAt: -1 })
      : await Subscription.findOne({ userId: user._id, status: 'active' }).sort({ createdAt: -1 });

    // Sync live state from Razorpay if user has an AutoPay subscription ID
    if (razorpay && user.razorpaySubscriptionId) {
      try {
        const liveSub: any = await razorpay.subscriptions.fetch(user.razorpaySubscriptionId);
        if (liveSub && liveSub.status) {
          const liveExpiry = liveSub.current_end
            ? new Date(liveSub.current_end * 1000 + 12 * 60 * 60 * 1000)
            : user.subscriptionExpiryDate;

          if (liveSub.status === 'active' && liveExpiry && (!user.subscriptionExpiryDate || liveExpiry > user.subscriptionExpiryDate)) {
            user.subscriptionExpiryDate = liveExpiry;
          }

          if (['cancelled', 'completed', 'expired', 'halted'].includes(liveSub.status)) {
            user.autoRenew = false;
          } else if (['active', 'authenticated'].includes(liveSub.status)) {
            user.autoRenew = !liveSub.ended_at && !liveSub.has_scheduled_changes && subRecord?.status !== 'cancelled';
          }

          user.subscriptionStatus = (liveSub.has_scheduled_changes || subRecord?.status === 'cancelled')
            ? 'cancelled'
            : liveSub.status;
          await user.save();

          if (subRecord) {
            subRecord.status = user.subscriptionStatus;
            subRecord.paidCount = liveSub.paid_count;
            subRecord.nextChargeAt = liveSub.charge_at ? new Date(liveSub.charge_at * 1000) : subRecord.nextChargeAt;
            if (liveExpiry) subRecord.endDate = liveExpiry;
            await subRecord.save();
          }
        }
      } catch (syncErr) {
        console.warn('[PAYMENT] Live Razorpay subscription sync skipped:', syncErr);
      }
    }

    res.status(200).json({
      plan: user.subscriptionPlan,
      subscriptionExpiryDate: user.subscriptionExpiryDate,
      razorpaySubscriptionId: user.razorpaySubscriptionId,
      subscriptionStatus: user.subscriptionStatus || 'none',
      autoRenew: user.autoRenew || false,
      nextChargeAt: subRecord?.nextChargeAt || user.subscriptionExpiryDate || null,
      paidCount: subRecord?.paidCount || 0,
      billingMode: subRecord?.billingMode || (user.autoRenew ? 'autopay' : 'one_time'),
      refundStatus: subRecord?.refundStatus || 'none',
      refundId: subRecord?.refundId || null,
      refundAmount: subRecord?.refundAmount || null
    });
  } catch (error) {
    console.error('Error fetching subscription status:', error);
    res.status(500).json({ error: 'Failed to fetch subscription status' });
  }
};

// Cancel AutoPay at End of Current Billing Cycle
export const cancelSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!razorpay) {
      res.status(500).json({ error: 'Razorpay is not configured on the server.' });
      return;
    }

    const user = await User.findById(req.user?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (!user.razorpaySubscriptionId) {
      res.status(400).json({ error: 'No active AutoPay subscription found to cancel.' });
      return;
    }

    // cancelAtCycleEnd = 1: customer retains access until paid period ends, no future auto-debits
    await razorpay.subscriptions.cancel(user.razorpaySubscriptionId, 1);

    user.autoRenew = false;
    user.subscriptionStatus = 'cancelled';
    await user.save();

    await Subscription.findOneAndUpdate(
      { razorpaySubscriptionId: user.razorpaySubscriptionId },
      { $set: { status: 'cancelled' } }
    );

    const expiryFormatted = user.subscriptionExpiryDate
      ? new Date(user.subscriptionExpiryDate).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        })
      : 'the end of your billing cycle';

    await Notification.create({
      userId: user._id,
      title: 'AutoPay Cancelled',
      message: `Your AutoPay renewal has been turned off. You will continue to have full access to ${user.subscriptionPlan} Plan until ${expiryFormatted}.`,
      type: 'info',
      category: 'subscription'
    }).catch(console.error);

    res.status(200).json({
      message: `AutoPay cancelled. You retain access until ${expiryFormatted}.`,
      autoRenew: false,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionExpiryDate: user.subscriptionExpiryDate
    });
  } catch (error: any) {
    console.error('Error cancelling subscription:', error);
    const errMsg = error?.error?.description || error?.message || 'Failed to cancel AutoPay subscription';
    res.status(500).json({ error: errMsg });
  }
};

// User submits a refund request for their latest paid subscription
export const requestRefund = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : 'Requested by customer';

    const sub = await Subscription.findOne({
      userId,
      razorpayPaymentId: { $exists: true, $ne: '' },
      refundStatus: { $ne: 'processed' }
    }).sort({ createdAt: -1 });

    if (!sub) {
      res.status(404).json({ error: 'No refundable payment found for your account.' });
      return;
    }

    if (sub.refundStatus === 'requested') {
      res.status(400).json({ error: 'A refund request is already pending review for this payment.' });
      return;
    }

    sub.refundStatus = 'requested';
    sub.refundReason = reason || 'Requested by customer';
    sub.refundRequestedAt = new Date();
    await sub.save();

    await Notification.create({
      userId,
      title: 'Refund Request Received',
      message: `Your refund request for KYROZ-PLUS ${sub.plan} Plan (Payment ID: ${sub.razorpayPaymentId}) has been submitted for admin review.`,
      type: 'info',
      category: 'subscription'
    }).catch(console.error);

    // Notify all admin users in-app
    const admins = await User.find({ role: 'admin' }).select('_id');
    if (admins.length > 0) {
      await Notification.insertMany(
        admins.map((a) => ({
          userId: a._id,
          title: 'New Refund Request 💸',
          message: `Refund requested for ${sub.plan} Plan (₹${sub.amount || 'N/A'}, Payment: ${sub.razorpayPaymentId}). Reason: ${sub.refundReason}`,
          type: 'warning',
          category: 'admin'
        }))
      ).catch(console.error);
    }

    res.status(200).json({
      message: 'Refund request submitted successfully. Our team will process it shortly.',
      refundStatus: 'requested',
      paymentId: sub.razorpayPaymentId
    });
  } catch (error) {
    console.error('Error requesting refund:', error);
    res.status(500).json({ error: 'Failed to submit refund request' });
  }
};

// Admin-only: List recent subscriptions & refund requests
export const getAdminSubscriptions = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const subs = await Subscription.find({ razorpayPaymentId: { $exists: true, $ne: '' } })
      .populate('userId', 'name email phone shopName subscriptionPlan autoRenew')
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json(subs);
  } catch (error) {
    console.error('Error listing subscriptions for admin:', error);
    res.status(500).json({ error: 'Failed to fetch subscriptions' });
  }
};

// Admin-only: Execute Razorpay Refund via Code & Revoke Access
export const issueRefund = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!razorpay) {
      res.status(500).json({ error: 'Razorpay is not configured on the server.' });
      return;
    }

    const { subscriptionRecordId, amountInInr, reason, speed } = req.body;
    if (!subscriptionRecordId) {
      res.status(400).json({ error: 'subscriptionRecordId is required' });
      return;
    }

    const sub = await Subscription.findById(subscriptionRecordId);
    if (!sub || !sub.razorpayPaymentId) {
      res.status(404).json({ error: 'Subscription payment record not found' });
      return;
    }

    if (sub.refundStatus === 'processed') {
      res.status(400).json({ error: 'This payment has already been refunded.' });
      return;
    }

    const refundInr = amountInInr !== undefined && Number(amountInInr) > 0
      ? Math.round(Number(amountInInr))
      : (sub.amount || DEFAULT_PLAN_PRICES_INR[sub.plan as PlanType] || 0);

    if (refundInr <= 0) {
      res.status(400).json({ error: 'Invalid refund amount' });
      return;
    }

    const refundParams: any = {
      amount: refundInr * 100,
      speed: speed === 'optimum' ? 'optimum' : 'normal',
      notes: {
        reason: reason || sub.refundReason || 'Admin approved refund',
        userId: sub.userId.toString(),
        adminId: req.user?.userId || ''
      }
    };

    const refund: any = await razorpay.payments.refund(sub.razorpayPaymentId, refundParams);

    // Cancel any linked AutoPay subscription immediately so user is never charged again
    if (sub.billingMode === 'autopay' && sub.razorpaySubscriptionId) {
      try {
        await razorpay.subscriptions.cancel(sub.razorpaySubscriptionId, false);
      } catch (cancelErr) {
        console.warn('[REFUND] Subscription already cancelled or ended:', cancelErr);
      }
    }

    sub.refundId = refund.id;
    sub.refundStatus = refund.status === 'processed' ? 'processed' : 'requested';
    sub.refundAmount = refundInr;
    sub.refundReason = reason || sub.refundReason || 'Admin approved refund';
    sub.refundedAt = new Date();
    sub.status = 'cancelled';
    await sub.save();

    const user = await User.findById(sub.userId);
    if (user) {
      user.subscriptionPlan = 'None';
      user.autoRenew = false;
      user.subscriptionStatus = 'cancelled';
      await user.save();

      await Notification.create({
        userId: user._id,
        title: 'Refund Initiated 💸',
        message: `A refund of ₹${refundInr} (Refund ID: ${refund.id}) has been initiated for your KYROZ-PLUS ${sub.plan} Plan and will reflect in 5-7 business days.`,
        type: 'info',
        category: 'subscription'
      }).catch(console.error);

      if (user.phone) {
        sendWhatsAppMessage(
          user.phone,
          `Dear ${user.shopName || user.name || 'Restaurant Owner'},\n\n💸 A refund of *₹${refundInr}* (Refund ID: ${refund.id}) has been initiated for your KYROZ+ *${sub.plan} Plan*.\n\nThe amount will be credited to your original payment method within 5–7 business days, and AutoPay has been stopped.\n\n— The KYROZ+ Team`
        ).catch(console.error);
      }
    }

    res.status(200).json({
      message: `Refund of ₹${refundInr} initiated successfully (ID: ${refund.id}).`,
      refundId: refund.id,
      refundStatus: sub.refundStatus,
      refundAmount: refundInr
    });
  } catch (error: any) {
    console.error('Error issuing Razorpay refund:', error);
    const errMsg = error?.error?.description || error?.message || 'Failed to issue refund';
    res.status(500).json({ error: errMsg });
  }
};
