'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Crown, Lock, ShieldCheck, KeyRound, Eye, EyeOff } from 'lucide-react';
import { API_URL } from '@/lib/api';

export default function PremiumLayout({ children }: { children: React.ReactNode }) {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    // Check if owner already unlocked this session
    const sessionUnlocked = sessionStorage.getItem('KYROZ-PLUS_premium_unlocked');
    if (sessionUnlocked === 'true') {
      setIsUnlocked(true);
    }

    const checkAccess = async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/me`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (res.ok) {
          const user = await res.json();
          const plan = user?.subscriptionPlan || user?.plan;
          
          // To access Premium features, user must be on Scale/Admin/Elite AND be the primary owner (no ownerId)
          if ((plan === 'Scale' || plan === 'Admin' || plan === 'Elite') && !user.ownerId) {
            setIsAuthorized(true);
            setHasPassword(!!user.hasPremiumPassword);
            // If no password set yet and not unlocked in session, allow them to view or configure
            if (!user.hasPremiumPassword && !sessionUnlocked) {
              setIsUnlocked(false);
            }
          } else {
            setIsAuthorized(false);
          }
        }
      } catch (error) {
        console.error('Failed to verify premium access', error);
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [router]);

  const handleUnlockOrSet = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setIsSubmitting(true);

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    try {
      if (!hasPassword) {
        // Setting password for the first time
        if (passwordInput.length < 4) {
          setPinError('Security password must be at least 4 characters');
          setIsSubmitting(false);
          return;
        }
        if (passwordInput !== confirmPasswordInput) {
          setPinError('Passwords do not match');
          setIsSubmitting(false);
          return;
        }

        const res = await fetch(`${API_URL}/api/auth/premium-password/set`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ password: passwordInput })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save security password');

        setHasPassword(true);
        setIsUnlocked(true);
        sessionStorage.setItem('KYROZ-PLUS_premium_unlocked', 'true');
      } else {
        // Verifying existing password
        const res = await fetch(`${API_URL}/api/auth/premium-password/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ password: passwordInput })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Incorrect security password');

        setIsUnlocked(true);
        sessionStorage.setItem('KYROZ-PLUS_premium_unlocked', 'true');
      }
    } catch (err: any) {
      setPinError(err.message || 'Verification failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center text-gold font-bold uppercase tracking-[0.3em]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-gold border-t-transparent rounded-full animate-spin"></div>
          Verifying Access...
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in duration-700">
        <div className="w-24 h-24 bg-gradient-to-br from-[#2a220a] to-[#111111] border border-[#d4af37]/30 rounded-3xl flex items-center justify-center mb-8 relative">
          <div className="absolute -top-3 -right-3 text-[#d4af37] animate-bounce">
            <Crown size={32} />
          </div>
          <Lock size={40} className="text-[#d4af37]" />
        </div>
        
        <h1 className="text-4xl md:text-5xl font-black text-foreground tracking-tight mb-4">
          Premium <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#d4af37] to-[#f3e5ab]">Access Only</span>
        </h1>
        
        <p className="text-foreground/60 text-lg max-w-xl mb-8">
          The features in this section, including Advanced Business Intelligence, Menu Engineering, and the Premium AI Consultant, are exclusively available to primary restaurant owners on the <strong className="text-gold">Scale Plan</strong>.
        </p>

        <button 
          onClick={() => router.push('/dashboard/account')}
          className="px-8 py-4 bg-gold text-black font-black text-sm uppercase tracking-widest rounded-full hover:scale-105 transition-transform"
        >
          Upgrade to Scale Plan
        </button>
      </div>
    );
  }

  // If Scale Owner hasn't unlocked with their security password this session:
  if (!isUnlocked) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#111111] border border-gold/30 rounded-3xl p-8 shadow-2xl shadow-gold/10 relative overflow-hidden animate-in fade-in zoom-in duration-500">
          <div className="absolute top-0 right-0 w-32 h-32 bg-gold/5 rounded-full blur-2xl pointer-events-none"></div>

          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-br from-gold/20 to-black border border-gold/40 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-gold/20">
              <KeyRound size={28} className="text-gold" />
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight">
              {hasPassword ? 'Owner Security Gate' : 'Create Owner Security Passcode'}
            </h2>
            <p className="text-gray-400 text-xs mt-2 leading-relaxed">
              {hasPassword 
                ? 'Enter your confidential owner passcode to access protected Scale Intelligence and Financial analytics.' 
                : 'Set a private passcode so ONLY you (the restaurant owner) can view this sensitive financial intelligence.'}
            </p>
          </div>

          {pinError && (
            <div className="mb-5 p-3 bg-red-950/60 border border-red-500/40 rounded-xl text-red-300 text-xs text-center">
              {pinError}
            </div>
          )}

          <form onSubmit={handleUnlockOrSet} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1 uppercase tracking-wider">
                {hasPassword ? 'Enter Owner Passcode' : 'Create Owner Passcode'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={hasPassword ? '••••••••' : 'Min 4 characters (e.g. 8492 or secret)'}
                  className="w-full px-4 py-3 bg-black border border-[#333333] rounded-xl focus:outline-none focus:border-gold text-white text-sm transition-colors pr-12 font-mono"
                  required
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {!hasPassword && (
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1 uppercase tracking-wider">
                  Confirm Passcode
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full px-4 py-3 bg-black border border-[#333333] rounded-xl focus:outline-none focus:border-gold text-white text-sm transition-colors font-mono"
                  required
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 py-3.5 bg-gold hover:bg-[#c5a028] disabled:opacity-50 text-black font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-gold/20 flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                  <span>Verifying...</span>
                </>
              ) : (
                <span>{hasPassword ? 'Unlock Premium Intelligence' : 'Save & Unlock Access'}</span>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-center gap-2 text-[11px] text-gray-500">
            <ShieldCheck size={14} className="text-gold" />
            <span>Encrypted with bcrypt & isolated to the primary owner</span>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
