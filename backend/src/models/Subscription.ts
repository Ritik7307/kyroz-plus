import mongoose, { Schema, Document } from 'mongoose';

export interface ISubscription extends Document {
  userId: mongoose.Types.ObjectId;
  razorpaySubscriptionId: string;
  razorpayPlanId?: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  processedPaymentIds?: string[];
  plan: 'Starter' | 'Growth' | 'Scale';
  billingMode: 'autopay' | 'one_time';
  amount?: number;
  currency?: string;
  status: 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'cancelled' | 'completed' | 'expired' | 'past_due';
  paidCount?: number;
  totalCount?: number;
  startDate: Date;
  endDate: Date;
  nextChargeAt?: Date;
  shortUrl?: string;
  refundId?: string;
  refundStatus?: 'none' | 'requested' | 'processed' | 'failed';
  refundAmount?: number;
  refundReason?: string;
  refundRequestedAt?: Date;
  refundedAt?: Date;
}

const SubscriptionSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    razorpaySubscriptionId: { type: String, required: true, index: true },
    razorpayPlanId: { type: String },
    razorpayPaymentId: { type: String, index: true },
    razorpayOrderId: { type: String },
    processedPaymentIds: { type: [String], default: [] },
    plan: { type: String, enum: ['Starter', 'Growth', 'Scale'], required: true },
    billingMode: { type: String, enum: ['autopay', 'one_time'], default: 'autopay' },
    amount: { type: Number },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed', 'expired', 'past_due'],
      default: 'active'
    },
    paidCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 120 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    nextChargeAt: { type: Date },
    shortUrl: { type: String },
    refundId: { type: String },
    refundStatus: { type: String, enum: ['none', 'requested', 'processed', 'failed'], default: 'none' },
    refundAmount: { type: Number },
    refundReason: { type: String },
    refundRequestedAt: { type: Date },
    refundedAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.models.Subscription || mongoose.model<ISubscription>('Subscription', SubscriptionSchema);
