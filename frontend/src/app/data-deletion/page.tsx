import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Trash2, ShieldAlert } from 'lucide-react';

export const metadata = {
  title: 'Data Deletion Instructions | KYROZ-PLUS',
  description: 'Self-service database erasure and data deletion instructions under the DPDP Act, 2023.',
};

export default function DataDeletionPage() {
  return (
    <div className="min-h-screen bg-black text-white/90 py-12 px-6 sm:px-12 lg:px-24">
      <div className="max-w-4xl mx-auto">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-white/50 hover:text-gold mb-8 transition-colors bg-white/5 hover:bg-white/10 px-4 py-2 rounded-lg"
        >
          <ArrowLeft size={20} />
          <span>Back to Dashboard</span>
        </Link>
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">KYROZ-PLUS — Data Deletion (DPDP Act 2023)</h1>
        <div className="text-sm text-white/60 mb-10 space-y-1">
          <p>Effective Date: 02 December 2026</p>
          <p>Data Fiduciary: KYROZ-PLUS Technologies Pvt Ltd</p>
        </div>

        <div className="space-y-8 text-white/80 leading-relaxed">
          <section className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <Trash2 size={22} />
              <h2 className="text-xl font-bold">Instant Self-Service Database Deletion</h2>
            </div>
            <p className="text-sm text-white/80">
              Under <strong>Section 12 of the Digital Personal Data Protection Act, 2023</strong>, you can permanently erase
              your account and all stored personal and restaurant data directly from our MongoDB database at any time using the
              two-step confirmation flow inside Account Settings:
            </p>
            <ol className="list-decimal list-inside text-sm text-white/70 space-y-1.5 pl-1">
              <li>Sign in to your KYROZ-PLUS account.</li>
              <li>Open <strong>Account Settings</strong> (<code className="text-gold">/dashboard/account</code>).</li>
              <li>Scroll to <strong>Privacy &amp; Data Erasure (DPDP Act 2023)</strong> and click <strong>Delete My Data Permanently</strong>.</li>
              <li>Complete both confirmation steps (confirm warning + type <code className="text-red-400 font-bold">DELETE</code>).</li>
            </ol>
            <div className="pt-2">
              <Link
                href="/dashboard/account"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition"
              >
                <ShieldAlert size={18} />
                Go to Account Settings to Delete Data
              </Link>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">What Gets Deleted From Our Database</h2>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-white/75 pl-2">
              <li>Your primary user profile, email, phone number, shop details, GST settings, and active login sessions</li>
              <li>Any child staff accounts or multi-outlet locations owned by your account</li>
              <li>All restaurant dishes, recipes, raw materials, inventory, wastage logs, SOPs, KOTs, orders, and customer CRM records</li>
              <li>WhatsApp conversations/reminders linked to your registered phone number</li>
              <li>Immediate cancellation of any active Razorpay Monthly AutoPay subscription so you are not charged again</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">Alternative: Email Deletion Request (If Unable to Log In)</h2>
            <p>
              If you cannot sign in, email <a href="mailto:info@kyrozplus.com" className="text-gold hover:underline">info@kyrozplus.com</a>{' '}
              with the subject line <strong>&quot;DPDP Data Deletion Request&quot;</strong> including your registered name, phone number,
              and email address. Verified email requests are processed within 30 days.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">Data Retained Under Statutory Law</h2>
            <p className="text-sm text-white/75">
              Once erased from KYROZ-PLUS, our database copies are permanently removed. However, regulated third parties such as
              Razorpay or banking partners may independently retain payment settlement or GST/tax audit records strictly as required
              by Indian tax, RBI, and accounting statutes. See our <Link href="/privacy-policy" className="text-gold underline">Privacy Policy</Link> for full details.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
