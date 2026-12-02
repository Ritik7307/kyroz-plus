import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy | KYROZ-PLUS',
  description: 'Privacy Policy for KYROZ-PLUS platform and services — compliant with the Digital Personal Data Protection Act, 2023 (DPDP Act) and DPDP Rules.',
};

export default function PrivacyPolicyPage() {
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

        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">KYROZ-PLUS Privacy Policy</h1>
        <div className="text-sm text-white/60 mb-4 space-y-1">
          <p>Effective Date: 02 December 2026</p>
          <p>Last Updated: 02 December 2026</p>
        </div>
        <div className="bg-[#d4af37]/10 border border-[#d4af37]/30 rounded-xl p-4 mb-10 text-sm text-[#d4af37]">
          <strong>DPDP Act 2023 Compliance Notice:</strong> This Privacy Policy is structured in accordance with India&apos;s{' '}
          <strong>Digital Personal Data Protection Act, 2023 (&quot;DPDP Act&quot;)</strong> and the Rules notified thereunder.
          KYROZ-PLUS Technologies Pvt Ltd (Aroma Agro International) acts as a <strong>Data Fiduciary</strong> under the DPDP Act.
        </div>

        <div className="space-y-10 text-white/80 leading-relaxed">

          {/* 1. Introduction */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">1. Introduction &amp; Identity of Data Fiduciary</h2>
            <p>
              Welcome to KYROZ-PLUS, a restaurant management and kitchen operating system operated by{' '}
              <strong>KYROZ-PLUS Technologies Pvt Ltd</strong> (powered by Aroma Agro International, hereinafter
              &quot;KYROZ-PLUS&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;), incorporated under the laws of India.
              We act as the <strong>Data Fiduciary</strong> under Section 2(i) of the Digital Personal Data Protection Act, 2023.
            </p>
            <p className="mt-3">
              This Privacy Policy gives you clear notice under <strong>Section 5 of the DPDP Act</strong> of what personal data
              we collect, why it is processed, every third-party system or platform to which data is pushed or processed,
              how long it is retained, and how you can exercise your right to instant erasure or grievance redressal. By signing up
              or enabling features, you give <strong>free, specific, informed, unconditional, and unambiguous consent</strong>.
            </p>
          </section>

          {/* 2. Personal Data We Collect */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">2. Personal Data We Collect</h2>
            <p>We collect only the personal data strictly necessary for restaurant and SaaS operations:</p>
            <ul className="list-disc list-inside mt-3 space-y-2 pl-2">
              <li><strong>Identity &amp; Contact Data:</strong> Full name, email address, phone/WhatsApp number, and 18+ age consent confirmation</li>
              <li><strong>Business &amp; Restaurant Data:</strong> Restaurant/shop name, business address, GST number, GST %, payment QR image, menu items, SOPs, recipes, costing masters, suppliers, wastage, and inventory records</li>
              <li><strong>Staff &amp; Outlet Data:</strong> Sub-account names, emails, roles, permissions, and multi-outlet branch details added by the owner</li>
              <li><strong>End-Customer CRM Data (Entered by Restaurant):</strong> Customer names, phone numbers, order bills, and KOT history</li>
              <li><strong>Subscription, AutoPay &amp; Refund Data:</strong> Selected plan, Razorpay Subscription ID, Razorpay Plan ID, Payment ID, AutoPay mandate status, billing cycle dates, and refund request/status metadata</li>
              <li><strong>Technical &amp; Session Data:</strong> Device/browser metadata, IP address, active session logs, and JWT authentication state</li>
              <li><strong>Communication &amp; AI Data:</strong> WhatsApp support/campaign messages, form assessments, voice audio for transcription, text queries, and SOP files submitted to AI assistants</li>
            </ul>
            <p className="mt-3">
              We do <strong>not</strong> store raw credit/debit card numbers, UPI PINs, bank passwords, or Aadhaar/biometric credentials on our servers. All sensitive payment instruments are tokenized and processed directly by Razorpay.
            </p>
          </section>

          {/* 3. Purposes & Consent */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">3. Specified Purposes &amp; Consent (Section 6, DPDP Act)</h2>
            <p>Your personal data is processed strictly for the following specified, lawful purposes:</p>
            <ul className="list-disc list-inside mt-3 space-y-2 pl-2">
              <li>Account registration, login security, staff role management, and multi-device session control</li>
              <li>Providing POS billing, KOT tracking, recipe costing, inventory tracking, and SOP library tools</li>
              <li>Processing subscription upgrades, Monthly AutoPay mandates (UPI AutoPay / Cards / eMandate), renewals, cancellations, and refunds</li>
              <li>Delivering transactional notifications, billing receipts, subscription reminders, and owner-initiated WhatsApp CRM messages</li>
              <li>Powering AI Chef, Business AI Insights, and AI Restaurant Consultant queries</li>
              <li>Customer support, dispute resolution, fraud prevention, and Indian tax/accounting compliance</li>
            </ul>
            <p className="mt-3">
              Under <strong>Section 6(4) of the DPDP Act</strong>, you may withdraw consent at any time by using the{' '}
              <Link href="/dashboard/account" className="text-gold hover:underline">Direct Account &amp; Data Deletion</Link> tool
              in Account Settings or writing to{' '}
              <a href="mailto:info@kyrozplus.com" className="text-gold hover:underline">info@kyrozplus.com</a>.
            </p>
          </section>

          {/* 4. Exact Third-Party Platforms Where Data Is Pushed / Processed */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">4. Exact Platforms &amp; Data Processors Where Your Data May Be Pushed</h2>
            <p>
              In the interest of full transparency under the DPDP Act, 2023, below is the complete list of third-party
              infrastructure and Data Processors to which relevant personal or operational data may be transmitted while delivering platform features:
            </p>
            <div className="mt-4 space-y-3">
              {[
                {
                  processor: '1. Razorpay Software Pvt. Ltd. (Payment Gateway, Monthly AutoPay & Refunds)',
                  data: 'Account holder name, email address, phone number, selected plan, subscription/mandate status, Razorpay Subscription/Order/Payment IDs, and refund reason/amount.',
                  purpose: 'One-time checkout, recurring UPI AutoPay / Card / eMandate authorization, automatic month-end billing, webhook verification, and issuing refunds.'
                },
                {
                  processor: '2. Meta Platforms, Inc. (WhatsApp Business Cloud API)',
                  data: 'Phone/WhatsApp numbers, restaurant/owner names, billing/POS receipts, subscription/AutoPay alerts, low-stock notifications, onboarding reminders, and owner-triggered CRM campaigns.',
                  purpose: 'Automated transactional WhatsApp notifications, customer bill delivery, and Scale-plan WhatsApp Marketing CRM (subject to Meta privacy terms and opt-out controls).'
                },
                {
                  processor: '3. AI Model & Voice Processing Providers (Groq, Google Gemini, OpenAI, KYROZ AI Core)',
                  data: 'Prompts/questions, uploaded SOP files, voice audio clips (for transcription/TTS), and summarized restaurant sales/menu/inventory context when you invoke Chef AI, Business AI, or AI Consultant.',
                  purpose: 'Generating AI operational answers, recipe guidance, voice transcription, and restaurant business insights.'
                },
                {
                  processor: '4. Email & OTP Providers (Resend & Gmail SMTP)',
                  data: 'Registered email address, one-time verification codes (OTPs), and account/password reset notifications.',
                  purpose: 'Sending password reset OTPs and essential transactional email alerts.'
                },
                {
                  processor: '5. Google Workspace / Google Sheets APIs',
                  data: 'Lead/assessment form submission details, phone numbers, and admin follow-up remarks (when Google Form / Lead Sync workflows are used).',
                  purpose: 'Synchronizing restaurant growth assessment leads and onboarding status.'
                },
                {
                  processor: '6. Cloud Database & Hosting Infrastructure (MongoDB Atlas, Render, Vercel)',
                  data: 'Encrypted account records, restaurant database collections, application API requests, and security/error logs.',
                  purpose: 'Secure cloud storage, TLS-encrypted API execution, and web application hosting.'
                }
              ].map((item) => (
                <div key={item.processor} className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <p className="font-semibold text-white text-sm">{item.processor}</p>
                  <p className="text-white/70 text-xs mt-1.5"><strong>Data Pushed:</strong> {item.data}</p>
                  <p className="text-white/60 text-xs mt-1"><strong>Purpose:</strong> {item.purpose}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm">
              We do <strong>not sell or rent</strong> your personal data to data brokers or unrelated advertisers. All Data Processors
              are bound by contractual confidentiality and security obligations.
            </p>
          </section>

          {/* 5. Cross-Border Data Transfer */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">5. Cross-Border Transfer of Personal Data (Section 16, DPDP Act)</h2>
            <p>
              Certain cloud, AI, email, and WhatsApp infrastructure providers (such as Meta, Groq, OpenAI, Google, Vercel, or Render)
              may process data on servers located outside India. Such transfers occur solely for providing requested SaaS features,
              under TLS encryption and contractual safeguards, and remain subject to any restrictions notified by the Central Government
              under <strong>Section 16 of the DPDP Act, 2023</strong>.
            </p>
          </section>

          {/* 6. Data Security */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">6. Security Safeguards &amp; Breach Intimation (Section 8, DPDP Act)</h2>
            <p>
              We implement reasonable technical and organizational security safeguards under <strong>Section 8(5) of the DPDP Act, 2023</strong>:
            </p>
            <ul className="list-disc list-inside mt-3 space-y-2 pl-2">
              <li>HTTPS/TLS encrypted data transmission across frontend, backend, database, and payment webhooks</li>
              <li>Bcrypt-hashed passwords, OTPs, and owner Premium security PINs</li>
              <li>JWT authentication with role-based access control (`user`, `manager`, `cook`, `billing`, `admin`)</li>
              <li>Timing-safe HMAC-SHA256 verification for Razorpay payments and recurring AutoPay webhooks</li>
              <li>Strict server-side ownership checks on payments, staff accounts, and administrative routes</li>
            </ul>
            <p className="mt-3">
              In the event of a personal data breach, we will notify the <strong>Data Protection Board of India</strong> and affected
              Data Principals in the manner prescribed under <strong>Section 8(6) of the DPDP Act</strong>.
            </p>
          </section>

          {/* 7. Your Rights & Direct DB Erasure */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">7. Your Rights as a Data Principal &amp; Direct Database Deletion</h2>
            <p>Under Sections 11–14 of the <strong>DPDP Act, 2023</strong>, you have the following rights:</p>
            <div className="mt-4 space-y-3">
              {[
                { right: 'Right to Access Information (Section 11)', desc: 'View a summary of personal data held in your Account Settings and request details of third-party processing.' },
                { right: 'Right to Correction & Instant Erasure (Section 12)', desc: 'Edit your profile directly or permanently erase all your personal and restaurant data directly from our MongoDB database via Dashboard → Account Settings → Delete My Data Permanently (with two-step confirmation).' },
                { right: 'Right to Grievance Redressal (Section 13)', desc: 'Contact our Grievance Officer for resolution within statutory timelines, with the right to escalate to the Data Protection Board of India.' },
                { right: 'Right to Nominate (Section 14)', desc: 'Nominate an authorized individual to exercise your DPDP rights in the event of death or incapacity.' },
              ].map(({ right, desc }) => (
                <div key={right} className="bg-white/5 rounded-xl p-4 border border-white/5">
                  <p className="font-semibold text-white text-sm">{right}</p>
                  <p className="text-white/60 text-sm mt-1">{desc}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 bg-[#d4af37]/10 border border-[#d4af37]/30 rounded-xl p-4 text-sm">
              <strong className="text-[#d4af37]">Self-Service Instant Erasure:</strong>{' '}
              Logged-in users can delete their entire account, child staff/outlet accounts, SOPs, inventory, orders, customers,
              sessions, and cancel active AutoPay directly from{' '}
              <Link href="/dashboard/account" className="text-gold underline font-semibold">Account Settings</Link> or review instructions on our{' '}
              <Link href="/data-deletion" className="text-gold underline font-semibold">Data Deletion Page</Link>.
            </div>
          </section>

          {/* 8. Retention */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">8. Data Retention</h2>
            <p>
              We erase personal data as soon as the specified purpose is no longer served or immediately upon your confirmation via the
              in-app <strong>Delete My Data Permanently</strong> action. Note that payment gateway settlement/GST tax logs independently
              held by Razorpay or banks may be retained by those regulated entities solely for statutory compliance under Indian tax,
              RBI, and PMLA laws.
            </p>
          </section>

          {/* 9. Children's Privacy */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">9. Children&apos;s Privacy (Section 9, DPDP Act)</h2>
            <p>
              KYROZ-PLUS is intended strictly for individuals aged <strong>18 years and above</strong>. Registration requires an
              explicit 18+ age consent confirmation. We do not knowingly collect or process personal data of children under 18.
            </p>
          </section>

          {/* 10. Grievance Officer */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">10. Grievance Officer &amp; Consent Manager Contact</h2>
            <p>
              Pursuant to <strong>Section 13 of the DPDP Act, 2023</strong> and the IT Rules, 2021, contact our Grievance Officer:
            </p>
            <div className="bg-white/5 p-6 rounded-xl mt-4 border border-white/10">
              <p className="font-semibold text-white">Grievance Officer — KYROZ-PLUS Technologies Pvt Ltd</p>
              <p className="mt-1">Email: <a href="mailto:info@kyrozplus.com" className="text-gold hover:underline">info@kyrozplus.com</a></p>
              <p>Website: <a href="https://kyrozplus.com" className="text-gold hover:underline">https://kyrozplus.com</a></p>
              <p>Phone: <a href="tel:+917887009800" className="text-gold hover:underline">+91 78870 09800</a></p>
              <p className="mt-3 text-white/60 text-sm">Acknowledgment &amp; grievance resolution within statutory DPDP Act timelines (maximum 30 days).</p>
            </div>
          </section>

          {/* 11. Changes */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">11. Updates to This Policy</h2>
            <p>
              Material updates to this Privacy Policy will be published here with an updated Effective Date and communicated via email
              or in-app notice prior to taking effect.
            </p>
          </section>

        </div>

        <div className="mt-12 pt-8 border-t border-white/10 text-center text-white/40 text-xs">
          <p>© 2026 KYROZ-PLUS Technologies Pvt Ltd. All rights reserved.</p>
          <p className="mt-1">Governed by the laws of the Republic of India (DPDP Act, 2023).</p>
        </div>
      </div>
    </div>
  );
}
