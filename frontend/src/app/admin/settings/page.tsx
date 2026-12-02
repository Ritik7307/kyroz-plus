'use client';

import React, { useState } from 'react';
import { 
  Settings, 
  Shield, 
  Bell, 
  Database, 
  Globe, 
  Lock, 
  Cpu,
  Save,
  RefreshCw,
  Server,
  Cloud,
  CreditCard,
  Copy,
  Check
} from 'lucide-react';
import { motion } from 'framer-motion';

import { API_URL } from '@/lib/api';

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState('Pricing');
  const [loading, setLoading] = useState(false);
  
  const [pricing, setPricing] = useState({
    basic: { price: 4999, discount: 50, finalPrice: 2499 },
    pro: { price: 9999, discount: 50, finalPrice: 4999 },
    elite: { price: 19999, discount: 50, finalPrice: 9999 }
  });
  const [webhookSecretInput, setWebhookSecretInput] = useState('');
  const [razorpayConfig, setRazorpayConfig] = useState<{
    hasWebhookSecret: boolean;
    maskedWebhookSecret: string;
    source: string;
    keyMode: string;
  } | null>(null);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [adminSubs, setAdminSubs] = useState<any[]>([]);
  const [refundingId, setRefundingId] = useState<string | null>(null);


  React.useEffect(() => {
    fetch(`${API_URL}/api/admin/settings/pricing`, { cache: 'no-store' })
      .then(res => {
        if (!res.ok) {
          if (res.status === 404) return null; // Setting not saved yet
          throw new Error('Network response was not ok');
        }
        return res.json();
      })
      .then(data => {
        if (data) {
          setPricing({
            basic: data.basic || data.starter || { price: 4999, discount: 50, finalPrice: 2499 },
            pro: data.pro || data.growth || { price: 9999, discount: 50, finalPrice: 4999 },
            elite: data.elite || data.scale || { price: 19999, discount: 50, finalPrice: 9999 }
          });
        }
      })
      .catch(err => console.error('Failed to load pricing:', err));

    const token = localStorage.getItem('token');
    if (token) {
      fetch(`${API_URL}/api/admin/razorpay-config`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      })
        .then(res => (res.ok ? res.json() : null))
        .then(cfg => {
          if (cfg) setRazorpayConfig(cfg);
        })
        .catch(err => console.error('Failed to load Razorpay config:', err));

      fetch(`${API_URL}/api/payments/admin/subscriptions`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      })
        .then(res => (res.ok ? res.json() : []))
        .then(list => {
          if (Array.isArray(list)) setAdminSubs(list);
        })
        .catch(err => console.error('Failed to load subscriptions:', err));
    }

  }, []);

  const handleIssueRefund = async (sub: any) => {
    const defaultAmt = sub.amount || 0;
    const amtInput = prompt(
      `Issue Razorpay Refund for ${sub.userId?.email || 'User'} (${sub.plan} Plan).\nEnter refund amount in ₹ (max ₹${defaultAmt}):`,
      String(defaultAmt)
    );
    if (!amtInput) return;
    const amountInInr = Number(amtInput);
    if (!amountInInr || amountInInr <= 0) {
      alert('Invalid refund amount.');
      return;
    }

    const reason = prompt('Refund reason (optional):', sub.refundReason || 'Admin approved refund') || 'Admin approved refund';
    if (!confirm(`Confirm Razorpay refund of ₹${amountInInr} for Payment ID ${sub.razorpayPaymentId}? This will also cancel their subscription access.`)) {
      return;
    }

    try {
      setRefundingId(sub._id);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/payments/admin/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          subscriptionRecordId: sub._id,
          amountInInr,
          reason
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || 'Refund initiated!');
        setAdminSubs(prev =>
          prev.map(item =>
            item._id === sub._id
              ? { ...item, refundStatus: data.refundStatus, refundId: data.refundId, refundAmount: data.refundAmount, status: 'cancelled' }
              : item
          )
        );
      } else {
        alert(data.error || 'Refund failed');
      }
    } catch (err) {
      console.error('Error issuing refund:', err);
      alert('Error issuing refund');
    } finally {
      setRefundingId(null);
    }
  };

  const handleSaveWebhookSecret = async () => {
    if (!webhookSecretInput.trim()) {
      alert('Please paste your Razorpay Webhook Secret first.');
      return;
    }
    try {
      setSavingWebhook(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/admin/razorpay-config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ webhookSecret: webhookSecretInput.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        setRazorpayConfig(prev => ({
          hasWebhookSecret: true,
          maskedWebhookSecret: data.maskedWebhookSecret,
          source: prev?.source === 'env' ? 'env' : 'admin_panel',
          keyMode: prev?.keyMode || 'live'
        }));
        setWebhookSecretInput('');
        alert('Razorpay Webhook Secret saved successfully!');
      } else {
        alert(data.error || 'Failed to save Webhook Secret');
      }
    } catch (err) {
      console.error(err);
      alert('Error saving Webhook Secret');
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSavePricing = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/admin/settings/pricing`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ value: pricing })
      });
      if (res.ok) {
        alert('Pricing updated successfully!');
      } else {
        const errText = await res.text();
        alert(`Failed to update pricing. Status: ${res.status}. Error: ${errText}`);
      }
    } catch (err) {
      console.error(err);
      alert('Error updating pricing');
    } finally {
      setLoading(false);
    }
  };


  const settingsTabs = [
    { name: 'Pricing', icon: Database },
    { name: 'Razorpay AutoPay', icon: CreditCard },
    { name: 'General', icon: Settings },
    { name: 'Security', icon: Shield },
    { name: 'Infrastructure', icon: Server },
    { name: 'AI Engine', icon: Cpu },
    { name: 'Notifications', icon: Bell },
  ];

  return (
    <div className="space-y-10 pb-20">
      <header>
        <div className="flex items-center gap-3 text-gold text-xs font-black uppercase tracking-[0.3em] mb-3">
          <span className="w-8 h-[1px] bg-gold"></span>
          System Config
        </div>
        <h1 className="text-4xl font-black tracking-tighter">GLOBAL <span className="text-gold">SETTINGS</span></h1>
        <p className="text-foreground/40 text-sm mt-2 font-medium">Fine-tune the KYROZ-PLUS neural network and platform-wide configurations.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* SIDEBAR TABS */}
        <div className="lg:col-span-3 space-y-2">
          {settingsTabs.map((tab) => (
            <button
              key={tab.name}
              onClick={() => setActiveTab(tab.name)}
              className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl transition-all duration-300 ${
                activeTab === tab.name 
                ? 'bg-gold/10 text-gold font-bold border border-gold/20 shadow-[0_0_20px_rgba(212,175,55,0.05)]' 
                : 'text-foreground/40 hover:text-foreground hover:bg-foreground/5 border border-transparent'
              }`}
            >
              <tab.icon size={20} />
              <span className="text-sm font-bold uppercase tracking-widest">{tab.name}</span>
            </button>
          ))}
        </div>

        {/* CONTENT AREA */}
        <div className="lg:col-span-9">
          <div className="bg-card glass-card rounded-[2.5rem] border border-foreground/5 p-12 shadow-2xl relative overflow-hidden min-h-[600px]">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-gold/5 rounded-full -mr-48 -mt-48 blur-[100px]"></div>
            
            <div className="relative z-10 space-y-12">
              <div className="flex items-center justify-between border-b border-foreground/5 pb-8">
                <div>
                  <h3 className="text-2xl font-black tracking-tight">{activeTab.toUpperCase()} CONTROLS</h3>
                  <p className="text-foreground/40 text-xs mt-1 font-bold uppercase tracking-widest">Update global parameters for {activeTab.toLowerCase()}</p>
                </div>
                <button className="p-3 bg-foreground/5 hover:bg-foreground/10 rounded-2xl text-gold transition-all border border-foreground/10 group">
                  <RefreshCw size={20} className="group-hover:rotate-180 transition-transform duration-700" />
                </button>
              </div>

              {activeTab === 'Pricing' && (
                <div className="space-y-8">
                  {['basic', 'pro', 'elite'].map((planKey) => {
                    const plan = pricing[planKey as keyof typeof pricing];
                    return (
                      <div key={planKey} className="bg-foreground/5 border border-foreground/10 rounded-2xl p-6">
                        <h4 className="text-lg font-black text-foreground uppercase tracking-widest mb-4">
                          {planKey === 'basic' ? 'KYROZ-PLUS Starter' : planKey === 'pro' ? 'KYROZ-PLUS Premium' : 'KYROZ-PLUS Scale'}
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div className="space-y-3">
                            <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/30">Base Price (₹)</label>
                            <input 
                              type="number"
                              value={plan.price === 0 && !String(plan.price).includes('0') ? '' : plan.price}
                              onChange={(e) => {
                                const newPrice = e.target.value === '' ? '' as any : Number(e.target.value);
                                setPricing(prev => ({
                                  ...prev,
                                  [planKey]: { 
                                    ...prev[planKey as keyof typeof pricing], 
                                    price: newPrice,
                                    finalPrice: Math.round(newPrice * (1 - plan.discount / 100))
                                  }
                                }))
                              }}
                              className="w-full bg-foreground/5 border border-foreground/10 rounded-xl p-4 text-sm font-bold text-foreground focus:outline-none focus:border-gold transition-all"
                            />
                          </div>
                          <div className="space-y-3">
                            <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/30">Discount (%)</label>
                            <input 
                              type="number"
                              min="0"
                              max="100"
                              value={plan.discount === 0 && !String(plan.discount).includes('0') ? '' : plan.discount}
                              onChange={(e) => {
                                const newDiscount = e.target.value === '' ? '' as any : Number(e.target.value);
                                setPricing(prev => ({
                                  ...prev,
                                  [planKey]: { 
                                    ...prev[planKey as keyof typeof pricing], 
                                    discount: newDiscount,
                                    finalPrice: Math.round(plan.price * (1 - newDiscount / 100))
                                  }
                                }))
                              }}
                              className="w-full bg-foreground/5 border border-foreground/10 rounded-xl p-4 text-sm font-bold text-foreground focus:outline-none focus:border-gold transition-all"
                            />
                          </div>
                          <div className="space-y-3">
                            <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/30">Final Price (₹)</label>
                            <input 
                              type="number"
                              value={plan.finalPrice === undefined ? Math.round(plan.price * (1 - plan.discount / 100)) : (plan.finalPrice === 0 && !String(plan.finalPrice).includes('0') ? '' : plan.finalPrice)}
                              onChange={(e) => setPricing(prev => ({
                                ...prev,
                                [planKey]: { ...prev[planKey as keyof typeof pricing], finalPrice: e.target.value === '' ? '' as any : Number(e.target.value) }
                              }))}
                              className="w-full bg-foreground/5 border border-foreground/10 rounded-xl p-4 text-sm font-bold text-green-600 dark:text-green-400 focus:outline-none focus:border-gold transition-all"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div className="pt-6 border-t border-foreground/5 flex justify-end">
                    <button 
                      onClick={handleSavePricing}
                      disabled={loading}
                      className="px-12 py-4 bg-gold-gradient text-black rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-2xl shadow-gold/20 flex items-center gap-3 hover:scale-105 transition-all disabled:opacity-50"
                    >
                      <Save size={18} /> {loading ? 'Saving...' : 'Update Pricing'}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'Razorpay AutoPay' && (
                <div className="space-y-8">
                  <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h4 className="text-lg font-black text-foreground uppercase tracking-widest">
                          Razorpay AutoPay Webhook Secret
                        </h4>
                        <p className="text-xs text-foreground/50 mt-1">
                          Paste the Webhook Secret from your Razorpay Dashboard to verify automatic month-end recurring charges.
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                          razorpayConfig?.hasWebhookSecret
                            ? 'bg-green-500/15 text-green-400 border-green-500/30'
                            : 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30'
                        }`}
                      >
                        {razorpayConfig?.hasWebhookSecret
                          ? `Configured (${razorpayConfig.maskedWebhookSecret})`
                          : 'Not Configured'}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/40">
                        Paste Razorpay Webhook Secret
                      </label>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="password"
                          value={webhookSecretInput}
                          onChange={(e) => setWebhookSecretInput(e.target.value)}
                          placeholder={razorpayConfig?.hasWebhookSecret ? 'Enter new secret to replace existing' : 'Paste your Razorpay Webhook Secret here'}
                          className="flex-1 bg-foreground/5 border border-foreground/10 rounded-xl p-4 text-sm font-bold text-foreground focus:outline-none focus:border-gold transition-all"
                        />
                        <button
                          type="button"
                          onClick={handleSaveWebhookSecret}
                          disabled={savingWebhook}
                          className="px-8 py-4 bg-gold-gradient text-black rounded-xl font-black uppercase text-[11px] tracking-widest shadow-xl shadow-gold/20 flex items-center justify-center gap-2 hover:scale-[1.02] transition-all disabled:opacity-50"
                        >
                          <Save size={16} /> {savingWebhook ? 'Saving...' : 'Save Secret'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-6 space-y-5">
                    <h4 className="text-sm font-black text-gold uppercase tracking-widest">
                      Webhook Setup Reference
                    </h4>

                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/40">Webhook URL</label>
                      <div className="flex items-center gap-2 bg-foreground/5 border border-foreground/10 rounded-xl px-4 py-3">
                        <code className="flex-1 text-xs sm:text-sm text-foreground break-all">
                          https://kyroz-plus-backend.onrender.com/api/payments/webhook
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy('url', 'https://kyroz-plus-backend.onrender.com/api/payments/webhook')}
                          className="p-2 rounded-lg hover:bg-foreground/10 text-gold transition"
                          title="Copy Webhook URL"
                        >
                          {copiedField === 'url' ? <Check size={16} /> : <Copy size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/40">Env Variable Name (for Render / .env)</label>
                      <div className="flex items-center gap-2 bg-foreground/5 border border-foreground/10 rounded-xl px-4 py-3">
                        <code className="flex-1 text-xs sm:text-sm text-foreground">RAZORPAY_WEBHOOK_SECRET</code>
                        <button
                          type="button"
                          onClick={() => handleCopy('env', 'RAZORPAY_WEBHOOK_SECRET')}
                          className="p-2 rounded-lg hover:bg-foreground/10 text-gold transition"
                          title="Copy Variable Name"
                        >
                          {copiedField === 'env' ? <Check size={16} /> : <Copy size={16} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Subscriptions & Refund Management */}
                  <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-black text-gold uppercase tracking-widest">
                          Subscriptions & Refunds
                        </h4>
                        <p className="text-xs text-foreground/40 mt-1">
                          Issue Razorpay refunds directly and review customer refund requests.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-foreground/50">{adminSubs.length} Records</span>
                    </div>

                    {adminSubs.length === 0 ? (
                      <p className="text-xs text-foreground/40 py-4">No paid Razorpay subscription records yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-foreground/10 text-foreground/40 uppercase tracking-wider">
                              <th className="py-3 pr-4">Customer</th>
                              <th className="py-3 pr-4">Plan / Amount</th>
                              <th className="py-3 pr-4">Mode</th>
                              <th className="py-3 pr-4">Payment ID</th>
                              <th className="py-3 pr-4">Refund</th>
                              <th className="py-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-foreground/5">
                            {adminSubs.map((sub) => (
                              <tr key={sub._id}>
                                <td className="py-3 pr-4">
                                  <div className="font-bold text-foreground">{sub.userId?.shopName || sub.userId?.name || 'User'}</div>
                                  <div className="text-foreground/40">{sub.userId?.email}</div>
                                </td>
                                <td className="py-3 pr-4">
                                  <span className="font-bold text-gold">{sub.plan}</span>
                                  {sub.amount ? <span className="text-foreground/60"> • ₹{sub.amount}</span> : null}
                                </td>
                                <td className="py-3 pr-4 uppercase font-bold text-foreground/70">
                                  {sub.billingMode === 'autopay' ? 'AutoPay' : 'One-Time'}
                                </td>
                                <td className="py-3 pr-4 font-mono text-[11px] text-foreground/60">
                                  {sub.razorpayPaymentId}
                                </td>
                                <td className="py-3 pr-4">
                                  {sub.refundStatus === 'processed' ? (
                                    <span className="px-2 py-0.5 rounded-full bg-green-500/15 text-green-400 font-bold">
                                      Refunded ₹{sub.refundAmount}
                                    </span>
                                  ) : sub.refundStatus === 'requested' ? (
                                    <div>
                                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-bold">
                                        Requested
                                      </span>
                                      {sub.refundReason && (
                                        <p className="text-[11px] text-foreground/40 mt-1 max-w-[180px] truncate" title={sub.refundReason}>
                                          {sub.refundReason}
                                        </p>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-foreground/30">—</span>
                                  )}
                                </td>
                                <td className="py-3 text-right">
                                  {sub.refundStatus !== 'processed' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleIssueRefund(sub)}
                                      disabled={refundingId === sub._id}
                                      className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 border border-red-500/30 font-bold hover:bg-red-500/25 transition disabled:opacity-50"
                                    >
                                      {refundingId === sub._id ? 'Refunding...' : 'Issue Refund'}
                                    </button>
                                  ) : (
                                    <span className="text-[11px] font-mono text-foreground/40">{sub.refundId}</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab !== 'Pricing' && activeTab !== 'Razorpay AutoPay' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-3">
                      <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/30">Platform Mode</label>
                      <select className="w-full bg-foreground/5 border border-foreground/10 rounded-2xl p-4 text-sm font-bold focus:outline-none focus:border-gold transition-all text-foreground">
                        <option>Production (Stable)</option>
                        <option>Maintenance Mode</option>
                        <option>Development (Sandbox)</option>
                      </select>
                    </div>
                    <div className="space-y-3">
                      <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/30">Global API Cache</label>
                      <div className="flex items-center gap-4 bg-foreground/5 border border-foreground/10 rounded-2xl p-4">
                        <div className="flex-1 text-sm font-bold">Enabled (Redis 7.0)</div>
                        <div className="w-12 h-6 bg-gold rounded-full relative">
                          <div className="absolute right-1 top-1 w-4 h-4 bg-background rounded-full"></div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-xs font-black uppercase tracking-[0.2em] text-foreground/30">Master Security Level</label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {['Standard', 'High', 'Maximum'].map((level) => (
                        <button 
                          key={level}
                          className={`py-4 rounded-2xl border text-xs font-black uppercase tracking-widest transition-all ${
                            level === 'High' 
                            ? 'bg-gold/10 border-gold text-gold' 
                            : 'bg-foreground/5 border-foreground/5 text-foreground/40 hover:bg-foreground/10'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-10 border-t border-foreground/5 flex justify-end gap-6">
                    <button className="px-10 py-4 text-foreground/20 font-black uppercase text-[11px] tracking-widest hover:text-foreground transition-all">
                      Reset Changes
                    </button>
                    <button className="px-16 py-4 bg-gold-gradient text-black rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-2xl shadow-gold/20 flex items-center gap-3 hover:scale-105 transition-all">
                      <Save size={18} /> Update Core
                    </button>
                  </div>
                </div>
              )}

              {/* Status Footer */}
              <div className="pt-12 flex items-center gap-8 text-[10px] font-black uppercase tracking-[0.2em] text-foreground/20">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Database: Connected
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  AI Cluster: Optimized
                </div>
                <div className="flex items-center gap-2">
                  <Globe size={12} /> Edge Nodes: 12 Active
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
