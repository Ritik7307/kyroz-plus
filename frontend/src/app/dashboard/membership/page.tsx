'use client';

import { useState, useEffect } from 'react';
import { API_URL } from '@/lib/api';

interface SubscriptionStatus {
  plan: string;
  subscriptionExpiryDate?: string;
  razorpaySubscriptionId?: string;
  subscriptionStatus: string;
  autoRenew: boolean;
  nextChargeAt?: string | null;
  paidCount?: number;
  billingMode?: 'autopay' | 'one_time';
  refundStatus?: 'none' | 'requested' | 'processed' | 'failed';
  refundId?: string | null;
  refundAmount?: number | null;
}

const PLAN_RANK: Record<string, number> = {
  None: 0,
  Starter: 1,
  Growth: 2,
  Scale: 3,
  Admin: 4
};

export default function MembershipPage() {
  const [currentPlan, setCurrentPlan] = useState<string>('None');
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [billingMode, setBillingMode] = useState<'autopay' | 'one_time'>('autopay');
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [pendingAutoPayPlan, setPendingAutoPayPlan] = useState<'Starter' | 'Growth' | 'Scale' | null>(null);
  const [mandateConsent, setMandateConsent] = useState(true);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [pricing, setPricing] = useState({
    starter: { price: 4999, discount: 50, finalPrice: 2499 },
    growth: { price: 9999, discount: 50, finalPrice: 4999 },
    scale: { price: 19999, discount: 50, finalPrice: 9999 }
  });

  const getFinalPrice = (plan: any) => {
    if (!plan) return 0;
    if (plan.finalPrice !== undefined && plan.finalPrice !== null) return plan.finalPrice;
    if (plan.discount !== undefined && plan.discount > 0) {
      return Math.round(plan.price * (1 - plan.discount / 100));
    }
    return plan.price || 0;
  };

  const normalizePlan = (rawPlan?: string) => {
    let plan = rawPlan || 'None';
    if (plan === 'Basic') plan = 'Starter';
    if (plan === 'Pro') plan = 'Growth';
    if (plan === 'Elite') plan = 'Scale';
    return plan;
  };

  const fetchSubscriptionStatus = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API_URL}/api/payments/subscription-status`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      if (res.ok) {
        const data: SubscriptionStatus = await res.json();
        setSubStatus(data);
        const normalized = normalizePlan(data.plan);
        const userStr = localStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : {};
        if (user.role === 'admin') {
          setCurrentPlan('Admin');
        } else {
          setCurrentPlan(normalized);
        }
        if (userStr) {
          user.subscriptionPlan = data.plan;
          user.plan = data.plan;
          user.subscriptionExpiryDate = data.subscriptionExpiryDate;
          user.autoRenew = data.autoRenew;
          user.subscriptionStatus = data.subscriptionStatus;
          localStorage.setItem('user', JSON.stringify(user));
        }
      }
    } catch (err) {
      console.error('Failed to fetch subscription status:', err);
    }
  };

  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);

    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      if (user.role === 'admin') {
        setCurrentPlan('Admin');
      } else {
        setCurrentPlan(normalizePlan(user.subscriptionPlan || user.plan));
      }
    }

    const fetchDynamicPricing = async () => {
      try {
        const res = await fetch(`${API_URL}/api/admin/settings/pricing`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data) {
            setPricing({
              starter: data.starter || data.basic || { price: 4999, discount: 50, finalPrice: 2499 },
              growth: data.growth || data.pro || { price: 9999, discount: 50, finalPrice: 4999 },
              scale: data.scale || data.elite || { price: 19999, discount: 50, finalPrice: 9999 }
            });
          }
        }
      } catch (err) {
        console.error('Failed to fetch pricing:', err);
      }
    };

    fetchDynamicPricing();
    fetchSubscriptionStatus();

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  const handleCancelAutoPay = async () => {
    if (!confirm('Are you sure you want to turn off Monthly AutoPay? You will keep full access until the end of your current billing cycle, and no future auto-debits will happen.')) {
      return;
    }

    setCancelling(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/payments/cancel-subscription`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || 'AutoPay cancelled successfully.');
        await fetchSubscriptionStatus();
      } else {
        alert(data.error || 'Failed to cancel AutoPay.');
      }
    } catch (err) {
      console.error('Cancel AutoPay error:', err);
      alert('Failed to cancel AutoPay. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  const handleRequestRefund = async () => {
    if (!refundReason.trim()) {
      alert('Please enter a brief reason for your refund request.');
      return;
    }

    setSubmittingRefund(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/payments/request-refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reason: refundReason.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || 'Refund request submitted.');
        setShowRefundModal(false);
        setRefundReason('');
        await fetchSubscriptionStatus();
      } else {
        alert(data.error || 'Could not submit refund request.');
      }
    } catch (err) {
      console.error('Refund request error:', err);
      alert('Failed to submit refund request. Please try again.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleUpgrade = (plan: 'Starter' | 'Growth' | 'Scale') => {
    if (billingMode === 'autopay') {
      setMandateConsent(true);
      setPendingAutoPayPlan(plan);
      return;
    }
    void executeUpgrade(plan);
  };

  const executeUpgrade = async (plan: 'Starter' | 'Growth' | 'Scale') => {
    setPendingAutoPayPlan(null);
    setIsLoading(plan);
    try {
      const token = localStorage.getItem('token');
      const userObj = JSON.parse(localStorage.getItem('user') || '{}');
      const displayName = plan === 'Growth' ? 'Premium' : plan;

      if (billingMode === 'autopay') {
        // 1. Create Monthly Recurring Subscription
        const subRes = await fetch(`${API_URL}/api/payments/create-subscription`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ plan })
        });

        const subData = await subRes.json();
        if (!subRes.ok) {
          alert(`Error: ${subData.error || 'Could not start AutoPay subscription'}`);
          setIsLoading(null);
          return;
        }

        // 2. Open Razorpay Subscription Checkout Modal (recurring: '1' enables UPI AutoPay, Card & eMandate)
        const options = {
          key: subData.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
          subscription_id: subData.subscription.id,
          recurring: '1',
          name: 'KYROZ-PLUS',
          description: `${displayName} Monthly AutoPay Mandate (₹${subData.amountInInr}/mo)`,
          handler: async function (response: any) {
            const verifyRes = await fetch(`${API_URL}/api/payments/verify`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id || subData.subscription.id,
                razorpay_signature: response.razorpay_signature,
                plan
              })
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              alert(`Monthly AutoPay Activated! Welcome to KYROZ-PLUS ${displayName}.`);
              localStorage.setItem('token', verifyData.token);
              localStorage.setItem('user', JSON.stringify(verifyData.user));
              setCurrentPlan(plan);
              window.location.reload();
            } else {
              alert(`Payment verification failed: ${verifyData.error}`);
            }
          },
          prefill: {
            name: userObj.name || '',
            email: userObj.email || '',
            contact: userObj.phone || ''
          },
          notes: {
            plan,
            billingMode: 'autopay'
          },
          theme: {
            color: '#d4af37'
          }
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', function (response: any) {
          alert(`AutoPay Setup Failed: ${response.error?.description || 'Please try again.'}`);
        });
        rzp.open();
      } else {
        // One-Time 30-Day Order Flow
        const orderRes = await fetch(`${API_URL}/api/payments/create-order`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ plan })
        });

        const orderData = await orderRes.json();
        if (!orderRes.ok) {
          alert(`Error: ${orderData.error}`);
          setIsLoading(null);
          return;
        }

        const options = {
          key: orderData.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
          amount: orderData.order.amount,
          currency: 'INR',
          name: 'KYROZ-PLUS',
          description: `Upgrade to ${displayName} Plan (30 Days)`,
          order_id: orderData.order.id,
          handler: async function (response: any) {
            const verifyRes = await fetch(`${API_URL}/api/payments/verify`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                plan
              })
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              alert('Payment Successful! Welcome to ' + displayName);
              localStorage.setItem('token', verifyData.token);
              localStorage.setItem('user', JSON.stringify(verifyData.user));
              setCurrentPlan(plan);
              window.location.reload();
            } else {
              alert(`Payment verification failed: ${verifyData.error}`);
            }
          },
          prefill: {
            name: userObj.name || '',
            email: userObj.email || '',
            contact: userObj.phone || ''
          },
          theme: {
            color: '#d4af37'
          }
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', function (response: any) {
          alert(`Payment Failed: ${response.error?.description || 'Please try again.'}`);
        });
        rzp.open();
      }
    } catch (error) {
      console.error('Error during upgrade:', error);
      alert('An error occurred. Please try again.');
    } finally {
      setIsLoading(null);
    }
  };

  const isPlanDisabled = (plan: 'Starter' | 'Growth' | 'Scale') => {
    if (isLoading !== null || currentPlan === 'Admin') return true;
    const currentRank = PLAN_RANK[currentPlan] ?? 0;
    const targetRank = PLAN_RANK[plan] ?? 0;
    if (currentRank > targetRank) return true;
    if (currentRank === targetRank) {
      // Allow activating AutoPay on current plan if user is currently on one-time mode
      if (billingMode === 'autopay' && !subStatus?.autoRenew) return false;
      return true;
    }
    return false;
  };

  const getButtonLabel = (plan: 'Starter' | 'Growth' | 'Scale', defaultLabel: string) => {
    if (isLoading === plan) return 'Processing...';
    const currentRank = PLAN_RANK[currentPlan] ?? 0;
    const targetRank = PLAN_RANK[plan] ?? 0;
    if (currentPlan === 'Admin' || currentRank > targetRank) {
      return plan === 'Starter' ? 'Included in Higher Plan' : 'Included in Higher Plan';
    }
    if (currentRank === targetRank) {
      if (billingMode === 'autopay' && !subStatus?.autoRenew) {
        return 'Enable Monthly AutoPay';
      }
      return subStatus?.autoRenew ? 'Current Plan (AutoPay Active)' : 'Current Plan';
    }
    return billingMode === 'autopay' ? `${defaultLabel} • AutoPay` : defaultLabel;
  };

  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto px-4">
      <header className="mb-10 text-center mt-8">
        <h2 className="text-4xl font-bold text-foreground tracking-wide">
          {currentPlan === 'Admin' ? 'Admin Control Center' : 'Choose Your Plan'}
        </h2>
        <p className="text-foreground/60 mt-4 text-lg">
          {currentPlan === 'Admin'
            ? 'As a Platform Administrator, you have full access to all elite features without any cost.'
            : 'Scale your restaurant operations with seamless monthly AutoPay or one-time billing.'}
        </p>

        {/* Current Plan & AutoPay Status Pill */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <div className="inline-flex items-center gap-2 bg-card px-6 py-2 rounded-full border border-border">
            <span className="text-foreground/60">Current Status: </span>
            <span className="text-[#d4af37] font-bold tracking-wider uppercase">
              {currentPlan === 'Admin' ? 'LIFETIME ACCESS (ADMIN)' : currentPlan}
            </span>
            {subStatus?.autoRenew && currentPlan !== 'Admin' && currentPlan !== 'None' && (
              <span className="ml-2 px-2.5 py-0.5 text-xs font-bold rounded-full bg-green-500/15 text-green-400 border border-green-500/30">
                AutoPay Active
              </span>
            )}
            {!subStatus?.autoRenew && subStatus?.subscriptionStatus === 'cancelled' && currentPlan !== 'None' && (
              <span className="ml-2 px-2.5 py-0.5 text-xs font-bold rounded-full bg-yellow-500/15 text-yellow-400 border border-yellow-500/30">
                AutoPay Cancelled
              </span>
            )}
          </div>

          {subStatus?.subscriptionExpiryDate && currentPlan !== 'Admin' && currentPlan !== 'None' && (
            <div className="inline-flex items-center gap-2 bg-card px-5 py-2 rounded-full border border-border text-sm text-foreground/70">
              <span>{subStatus.autoRenew ? 'Next Auto-Debit:' : 'Valid Until:'}</span>
              <span className="font-semibold text-foreground">
                {new Date(subStatus.nextChargeAt || subStatus.subscriptionExpiryDate).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric'
                })}
              </span>
            </div>
          )}

          {subStatus?.autoRenew && currentPlan !== 'Admin' && (
            <button
              onClick={handleCancelAutoPay}
              disabled={cancelling}
              className="px-4 py-2 rounded-full text-xs font-bold border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition disabled:opacity-50"
            >
              {cancelling ? 'Cancelling...' : 'Turn Off AutoPay'}
            </button>
          )}

          {currentPlan !== 'Admin' && currentPlan !== 'None' && subStatus?.refundStatus !== 'processed' && (
            subStatus?.refundStatus === 'requested' ? (
              <span className="px-4 py-2 rounded-full text-xs font-bold border border-amber-500/30 bg-amber-500/10 text-amber-400">
                Refund Requested (Under Review)
              </span>
            ) : (
              <button
                onClick={() => setShowRefundModal(true)}
                className="px-4 py-2 rounded-full text-xs font-bold border border-border bg-card text-foreground/70 hover:text-foreground hover:border-foreground/40 transition"
              >
                Request Refund
              </button>
            )
          )}
        </div>

        {/* Billing Mode Selector */}
        {currentPlan !== 'Admin' && (
          <div className="mt-7 inline-flex items-center p-1.5 rounded-2xl bg-card border border-border">
            <button
              type="button"
              onClick={() => setBillingMode('autopay')}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                billingMode === 'autopay'
                  ? 'bg-[#d4af37] text-black shadow-md'
                  : 'text-foreground/60 hover:text-foreground'
              }`}
            >
              <span>Monthly AutoPay</span>
              <span className={`text-[10px] uppercase px-2 py-0.5 rounded-full font-black ${
                billingMode === 'autopay' ? 'bg-black/20 text-black' : 'bg-[#d4af37]/15 text-[#d4af37]'
              }`}>
                Recommended
              </span>
            </button>
            <button
              type="button"
              onClick={() => setBillingMode('one_time')}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                billingMode === 'one_time'
                  ? 'bg-foreground text-background shadow-md'
                  : 'text-foreground/60 hover:text-foreground'
              }`}
            >
              One-Time (30 Days)
            </button>
          </div>
        )}
        {currentPlan !== 'Admin' && (
          <p className="text-xs text-foreground/50 mt-2">
            {billingMode === 'autopay'
              ? 'Supports UPI AutoPay, Credit/Debit Cards & Netbanking eMandate. Automatically renews every month; cancel anytime.'
              : 'Pay once for 30 days of access. Requires manual renewal next month.'}
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-12 max-w-5xl mx-auto w-full">
        {/* Starter Plan */}
        <div className="bg-card border border-border rounded-3xl p-8 hover:border-[#444] transition flex flex-col">
          <h3 className="text-xl font-bold text-foreground mb-2 uppercase tracking-widest">KYROZ-PLUS Starter</h3>
          <div className="flex flex-col mb-6">
            {pricing.starter.price > getFinalPrice(pricing.starter) ? (
              <span className="text-xl font-bold text-foreground/40 line-through">₹{pricing.starter.price}</span>
            ) : null}
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-foreground">₹{getFinalPrice(pricing.starter)}</span>
              <span className="text-foreground/50">/mo</span>
            </div>
            <span className="text-[#d4af37] text-sm font-bold mt-1">Founding Member Price</span>
          </div>
          <p className="text-foreground/50 text-sm mb-6 pb-6 border-b border-border">Billing and team control.</p>
          <div className="mb-6">
            <h4 className="text-sm font-bold text-foreground/60 uppercase tracking-wider mb-2">Best For:</h4>
            <ul className="text-sm text-foreground/50 space-y-1">
              <li>• New restaurant</li>
              <li>• Café</li>
              <li>• Single cuisine setup</li>
              <li>• Small outlet</li>
            </ul>
          </div>
          <div className="mb-8 flex-1">
            <h4 className="text-sm font-bold text-foreground/60 uppercase tracking-wider mb-3">Includes:</h4>
            <ul className="space-y-3">
              {['POS Terminal', 'KOT Display', 'WhatsApp Billing', 'Customer Directory', 'Sales Analytics', 'Team Management', '1 Cuisine SOP Library Access'].map(feature => (
                <li key={feature} className="flex items-start gap-3 text-sm text-foreground/70">
                  <span className="text-[#d4af37]">✓</span> {feature}
                </li>
              ))}
            </ul>
          </div>

          <button
            onClick={() => handleUpgrade('Starter')}
            disabled={isPlanDisabled('Starter')}
            className={`w-full py-3.5 rounded-xl font-bold transition-all ${
              isPlanDisabled('Starter')
                ? 'bg-foreground/10 text-foreground/40 cursor-not-allowed border border-border'
                : 'border border-border hover:bg-foreground/5 text-foreground'
            }`}
          >
            {getButtonLabel('Starter', 'Get Started')}
          </button>
        </div>

        {/* Premium Plan */}
        <div className="bg-gradient-to-b from-[#1a1505] to-card border-2 border-[#d4af37]/80 rounded-3xl p-8 relative transform md:-translate-y-4 shadow-[0_10px_40px_rgba(212,175,55,0.15)] flex flex-col z-10">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#d4af37] text-black text-xs font-bold px-4 py-1 rounded-full uppercase tracking-wider shadow-md">
            Recommended
          </div>
          <h3 className="text-xl font-bold text-[#d4af37] mb-2 uppercase tracking-widest">KYROZ-PLUS Premium</h3>
          <div className="flex flex-col mb-6">
            {pricing.growth.price > getFinalPrice(pricing.growth) ? (
              <span className="text-xl font-bold text-foreground/40 line-through">₹{pricing.growth.price}</span>
            ) : null}
            <div className="flex items-baseline gap-2">
              <span className="text-5xl font-extrabold text-[#d4af37]">₹{getFinalPrice(pricing.growth)}</span>
              <span className="text-foreground/50">/mo</span>
            </div>
            <span className="text-[#d4af37] text-sm font-bold mt-1">Founding Member Price</span>
          </div>
          <p className="text-foreground/50 text-sm mb-6 pb-6 border-b border-border">The kitchen system that runs without a head chef.</p>
          <div className="mb-6">
            <h4 className="text-sm font-bold text-foreground/60 uppercase tracking-wider mb-2">Best For:</h4>
            <ul className="text-sm text-foreground/50 space-y-1">
              <li>• Running restaurants</li>
              <li>• Multi-cuisine restaurants</li>
              <li>• Owners focused on profit and consistency</li>
            </ul>
          </div>
          <div className="mb-8 flex-1">
            <h4 className="text-sm font-bold text-foreground/60 uppercase tracking-wider mb-3">Includes:</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-3 text-sm text-foreground font-medium">
                <span className="text-[#d4af37]">✓</span> Everything in Starter
              </li>
              {['Full SOP Library', 'KYROZ-PLUS+ Base Access', 'Costing Master', 'Inventory Management', 'KYROZ-PLUS KOSA (AI Assistance)', 'Menu Engineering', 'Priority Support'].map(feature => (
                <li key={feature} className="flex items-start gap-3 text-sm text-foreground/70">
                  <span className="text-[#d4af37]">✓</span> {feature}
                </li>
              ))}
            </ul>
          </div>

          <button
            onClick={() => handleUpgrade('Growth')}
            disabled={isPlanDisabled('Growth')}
            className={`w-full py-3.5 rounded-xl font-bold transition-all shadow-lg ${
              isPlanDisabled('Growth')
                ? 'bg-foreground/10 text-foreground/40 cursor-not-allowed border border-border'
                : 'bg-[#d4af37] hover:bg-[#c5a028] text-black shadow-[#d4af37]/20 hover:shadow-[#d4af37]/40'
            }`}
          >
            {getButtonLabel('Growth', 'Get Premium')}
          </button>
        </div>

        {/* Scale Plan */}
        <div className="bg-card border border-border rounded-3xl p-8 hover:border-[#444] transition flex flex-col relative overflow-hidden">
          <h3 className="text-xl font-bold text-foreground mb-2 uppercase tracking-widest">KYROZ-PLUS Scale</h3>
          <div className="flex flex-col mb-6">
            {pricing.scale.price > getFinalPrice(pricing.scale) ? (
              <span className="text-xl font-bold text-foreground/40 line-through">₹{pricing.scale.price}</span>
            ) : null}
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-foreground">₹{getFinalPrice(pricing.scale)}</span>
              <span className="text-foreground/50">/mo</span>
            </div>
            <span className="text-[#d4af37] text-sm font-bold mt-1">Founding Member Price</span>
          </div>
          <p className="text-foreground/50 text-sm mb-6 pb-6 border-b border-border">Multi-outlet growth.</p>
          <div className="mb-6">
            <h4 className="text-sm font-bold text-foreground/60 uppercase tracking-wider mb-2">Best For:</h4>
            <ul className="text-sm text-foreground/50 space-y-1">
              <li>• Growing restaurant brands</li>
              <li>• Multi-outlet businesses</li>
              <li>• Expansion-focused owners</li>
            </ul>
          </div>
          <div className="mb-8 flex-1">
            <h4 className="text-sm font-bold text-foreground/60 uppercase tracking-wider mb-3">Includes:</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-3 text-sm text-foreground font-medium">
                <span className="text-[#d4af37]">✓</span> Everything in Premium
              </li>
              <li className="flex items-start gap-3 text-sm text-foreground/70">
                <span className="text-[#d4af37]">✓</span> Multi-Outlet Dashboard
              </li>
              <li className="flex items-start gap-3 text-sm text-foreground/70">
                <span className="text-[#d4af37]">✓</span> Marketing Engine
              </li>
              <li className="flex items-start gap-3 text-sm text-foreground/70">
                <span className="text-[#d4af37]">✓</span> Advanced Business Intelligence
              </li>
              <li className="flex items-start gap-3 text-sm text-foreground/70">
                <span className="text-[#d4af37]">✓</span> Premium AI Restaurant Consultant
              </li>
            </ul>
          </div>

          <button
            onClick={() => handleUpgrade('Scale')}
            disabled={isPlanDisabled('Scale')}
            className={`w-full py-3.5 rounded-xl font-bold transition-all ${
              isPlanDisabled('Scale')
                ? 'bg-foreground/10 text-foreground/40 cursor-not-allowed border border-border'
                : 'bg-[#d4af37] hover:bg-[#c5a028] text-black shadow-[#d4af37]/20 hover:shadow-[#d4af37]/40'
            }`}
          >
            {getButtonLabel('Scale', 'Upgrade to Scale')}
          </button>
        </div>
      </div>

      {/* AutoPay Mandate Confirmation Modal */}
      {pendingAutoPayPlan && (() => {
        const planKey = pendingAutoPayPlan === 'Starter' ? 'starter' : pendingAutoPayPlan === 'Growth' ? 'growth' : 'scale';
        const displayName = pendingAutoPayPlan === 'Growth' ? 'Premium' : pendingAutoPayPlan;
        const planPrice = getFinalPrice(pricing[planKey]);
        const nextBillingDate = new Date();
        nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
        const nextBillingFormatted = nextBillingDate.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });

        return (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-card border border-[#d4af37]/40 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-[#d4af37]/15 text-[#d4af37] border border-[#d4af37]/30 mb-2">
                    Monthly AutoPay Mandate
                  </span>
                  <h3 className="text-2xl font-black text-foreground">
                    KYROZ-PLUS {displayName}
                  </h3>
                </div>
                <button
                  onClick={() => setPendingAutoPayPlan(null)}
                  className="text-foreground/50 hover:text-foreground text-xl font-bold px-2"
                >
                  ✕
                </button>
              </div>

              <div className="bg-foreground/5 border border-border rounded-2xl p-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-foreground/60">Payment Mode</span>
                  <span className="font-bold text-foreground">UPI AutoPay / Card / eMandate</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground/60">Amount Due Today</span>
                  <span className="font-black text-[#d4af37]">₹{planPrice}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground/60">Recurring Monthly Charge</span>
                  <span className="font-bold text-foreground">₹{planPrice} / month</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2.5">
                  <span className="text-foreground/60">Next Auto-Debit Date</span>
                  <span className="font-bold text-green-400">{nextBillingFormatted}</span>
                </div>
              </div>

              <label className="flex items-start gap-3 text-xs text-foreground/70 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mandateConsent}
                  onChange={(e) => setMandateConsent(e.target.checked)}
                  className="mt-0.5 accent-[#d4af37] w-4 h-4 shrink-0"
                />
                <span>
                  I approve setting up a recurring monthly AutoPay mandate for <strong>₹{planPrice}/month</strong> via Razorpay. AutoPay will renew automatically each month on the cycle date and can be turned off anytime from this page.
                </span>
              </label>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingAutoPayPlan(null)}
                  className="flex-1 py-3 rounded-xl font-bold border border-border text-foreground/70 hover:bg-foreground/5 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!mandateConsent}
                  onClick={() => executeUpgrade(pendingAutoPayPlan)}
                  className="flex-[2] py-3 rounded-xl font-black bg-[#d4af37] hover:bg-[#c5a028] text-black transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Approve Mandate & Pay ₹{planPrice}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* User Refund Request Modal */}
      {showRefundModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-foreground">Request Refund</h3>
              <button
                onClick={() => setShowRefundModal(false)}
                className="text-foreground/50 hover:text-foreground text-xl font-bold px-2"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-foreground/60 leading-relaxed">
              Submit a refund request for your recent subscription payment. Once approved by our team, the refund is processed back to your original UPI/Card method via Razorpay within 5–7 business days.
            </p>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-foreground/50 block mb-2">
                Reason for Refund
              </label>
              <textarea
                rows={3}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Tell us why you would like a refund..."
                className="w-full bg-foreground/5 border border-border rounded-xl p-3 text-sm text-foreground focus:outline-none focus:border-[#d4af37]"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowRefundModal(false)}
                className="flex-1 py-3 rounded-xl font-bold border border-border text-foreground/70 hover:bg-foreground/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRequestRefund}
                disabled={submittingRefund}
                className="flex-1 py-3 rounded-xl font-black bg-[#d4af37] hover:bg-[#c5a028] text-black transition disabled:opacity-50"
              >
                {submittingRefund ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
