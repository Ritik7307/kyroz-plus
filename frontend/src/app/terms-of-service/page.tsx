import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service | KYROZ-PLUS',
  description: 'Terms of Service, Subscription AutoPay Terms, Cancellation & Refund Policy for KYROZ-PLUS.',
};

export default function TermsOfServicePage() {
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
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">KYROZ-PLUS Terms of Service</h1>
        <div className="text-sm text-white/60 mb-10 space-y-1">
          <p>Effective Date: 02 December 2026</p>
          <p>Last Updated: 02 December 2026</p>
          <p>Operator: KYROZ-PLUS Technologies Pvt Ltd (powered by Aroma Agro International)</p>
        </div>

        <div className="space-y-8 text-white/80 leading-relaxed">
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">1. Acceptance &amp; Eligibility (18+ Consent)</h2>
            <p>
              By creating an account or using KYROZ-PLUS, you agree to these Terms of Service and our{' '}
              <Link href="/privacy-policy" className="text-gold underline">Privacy Policy</Link>.
              In accordance with the Digital Personal Data Protection Act, 2023 (DPDP Act), you confirm that you are
              at least <strong>18 years of age</strong> and legally competent to enter into a binding agreement.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">2. Platform Services</h2>
            <p>
              KYROZ-PLUS provides a cloud-based Restaurant &amp; Kitchen Operating System including POS billing, KOT management,
              SOP library access, recipe costing, inventory &amp; wastage controls, multi-outlet management, WhatsApp CRM tools,
              and AI assistants (Chef AI, Business AI, and AI Restaurant Consultant).
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">3. Subscriptions, Monthly AutoPay &amp; Recurring Mandates</h2>
            <ul className="list-disc list-inside space-y-2 text-white/75 pl-2">
              <li>
                <strong>Billing Modes:</strong> Paid plans (Starter, Premium/Growth, Scale) are offered either as{' '}
                <strong>Monthly AutoPay (Recurring Subscription)</strong> or as a <strong>One-Time 30-Day Payment</strong>,
                processed securely through <strong>Razorpay Software Pvt. Ltd.</strong>
              </li>
              <li>
                <strong>Recurring Mandate Authorization:</strong> When you choose Monthly AutoPay, you explicitly authorize
                KYROZ-PLUS and Razorpay to set up a recurring payment mandate (via UPI AutoPay, Credit/Debit Card, or
                Netbanking eMandate) for the displayed monthly plan price. The first billing cycle is charged upon mandate
                authorization, and subsequent cycles are automatically debited at the end of each monthly cycle.
              </li>
              <li>
                <strong>Failed Auto-Debits:</strong> If an automatic monthly renewal fails, Razorpay retries automatically
                during the pending window. If retries fail and the subscription is halted or expires, paid plan access pauses
                until a valid payment method is authorized.
              </li>
              <li>
                <strong>Price Changes:</strong> Platform pricing may be updated from time to time. Changes do not retroactively
                alter already-paid billing cycles without prior notice.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">4. Cancellation &amp; Refund Policy</h2>
            <ul className="list-disc list-inside space-y-2 text-white/75 pl-2">
              <li>
                <strong>Turning Off AutoPay:</strong> You may cancel Monthly AutoPay anytime directly from{' '}
                <Link href="/dashboard/membership" className="text-gold underline">Dashboard → Membership</Link> using{' '}
                <strong>Turn Off AutoPay</strong>. Cancellation stops all future recurring auto-debits while allowing you
                to retain full plan access until the end of your already-paid billing cycle.
              </li>
              <li>
                <strong>Refund Requests:</strong> If you experience a billing issue or wish to request a refund, submit a
                request directly from <strong>Dashboard → Membership → Request Refund</strong> with your reason.
              </li>
              <li>
                <strong>Refund Processing:</strong> Approved refunds are issued back to your original payment method
                (UPI / Card / Netbanking) via Razorpay and typically reflect within <strong>5–7 business days</strong>,
                subject to banking settlement timelines. Upon refund processing, the corresponding subscription access and
                any active AutoPay mandate are cancelled immediately.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">5. User Responsibilities &amp; Third-Party Integrations</h2>
            <p>
              Users must provide accurate business/GST details, safeguard account passwords and Premium PINs, and ensure
              lawful compliance when sending WhatsApp receipts or marketing campaigns via Meta&apos;s WhatsApp Business Platform
              (including honoring customer opt-outs). AI outputs (recipes, costing suggestions, business insights) are advisory
              aids and should be reviewed by the restaurant owner prior to commercial decisions.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">6. Account &amp; Data Deletion (DPDP Act)</h2>
            <p>
              You may permanently erase your account and all stored personal and restaurant data directly from{' '}
              <Link href="/dashboard/account" className="text-gold underline">Account Settings → Delete My Data Permanently</Link>{' '}
              (with two-step confirmation). Deletion also cancels any active Razorpay AutoPay subscription. For details, see our{' '}
              <Link href="/data-deletion" className="text-gold underline">Data Deletion Page</Link>.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">7. Intellectual Property</h2>
            <p>
              All KYROZ-PLUS software, UI, branding, master SOP templates, and documentation remain the exclusive intellectual
              property of KYROZ-PLUS Technologies Pvt Ltd. You retain ownership of your own restaurant data, custom menus,
              and customer records uploaded to the platform.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">8. Limitation of Liability &amp; Termination</h2>
            <p>
              KYROZ-PLUS is provided on an &quot;as available&quot; basis. To the maximum extent permitted under Indian law,
              our aggregate liability for any claim arising out of platform usage is limited to the subscription fees paid by
              you in the preceding billing cycle. We reserve the right to suspend or terminate accounts that engage in fraud,
              unauthorized API probing, or violation of these Terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">9. Governing Law &amp; Contact</h2>
            <p className="mb-4">
              These Terms of Service are governed by and construed in accordance with the laws of the Republic of India.
            </p>
            <div className="bg-white/5 p-6 rounded-xl border border-white/10 space-y-1">
              <p className="font-semibold text-white">KYROZ-PLUS Technologies Pvt Ltd (Aroma Agro International)</p>
              <p>Email: <a href="mailto:info@kyrozplus.com" className="text-gold hover:underline">info@kyrozplus.com</a></p>
              <p>Website: <a href="https://kyrozplus.com" className="text-gold hover:underline">https://kyrozplus.com</a></p>
              <p>Phone: <a href="tel:+917887009800" className="text-gold hover:underline">+91 78870 09800</a></p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
