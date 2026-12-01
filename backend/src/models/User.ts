import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  password?: string; // For staff accounts
  name?: string;
  shopName?: string;
  shopAddress?: string;
  gstNumber?: string;
  gstPercentage?: number;
  phone?: string;
  role: 'admin' | 'manager' | 'cook' | 'billing' | 'user';
  permissions: string[]; // List of accessible module IDs
  subscriptionPlan: 'None' | 'Starter' | 'Growth' | 'Scale' | 'Admin';
  subscriptionExpiryDate?: Date;
  razorpaySubscriptionId?: string;
  razorpayPlanId?: string;
  subscriptionStatus?: 'none' | 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'cancelled' | 'completed' | 'expired';
  autoRenew?: boolean;
  selectedSopCategory?: string;
  ownerId?: mongoose.Types.ObjectId; // Links staff to their Manager
  otpHash?: string;
  otpExpiresAt?: Date;
  paymentQrCode?: string;
  isLocation?: boolean;
  isAgeConsent18Plus?: boolean;
  whatsappConnected?: boolean;
  whatsappCredentials?: {
    wabaId?: string;
    phoneNumberId?: string;
    accessToken?: string;
  };
  premiumPasswordHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema: Schema = new Schema(
  {
    email: { type: String, required: true, unique: true },
    password: { type: String },
    name: { type: String },
    phone: { type: String },
    shopName: { type: String },
    shopAddress: { type: String },
    gstNumber: { type: String },
    gstPercentage: { type: Number, default: 5 },
    role: { type: String, enum: ['admin', 'manager', 'cook', 'billing', 'user'], default: 'user' },
    permissions: { type: [String], default: [] },
    subscriptionPlan: { type: String, enum: ['None', 'Starter', 'Growth', 'Scale', 'Admin'], default: 'None' },
    subscriptionExpiryDate: { type: Date },
    razorpaySubscriptionId: { type: String },
    razorpayPlanId: { type: String },
    subscriptionStatus: {
      type: String,
      enum: ['none', 'created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed', 'expired'],
      default: 'none'
    },
    autoRenew: { type: Boolean, default: false },
    selectedSopCategory: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
    otpHash: { type: String },
    otpExpiresAt: { type: Date },
    paymentQrCode: { type: String },
    isLocation: { type: Boolean, default: false },
    isAgeConsent18Plus: { type: Boolean, default: false },
    whatsappConnected: { type: Boolean, default: false },
    whatsappCredentials: {
      wabaId: { type: String },
      phoneNumberId: { type: String },
      accessToken: { type: String },
    },
    premiumPasswordHash: { type: String }
  },
  { timestamps: true }
);

UserSchema.index({ ownerId: 1 });

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
