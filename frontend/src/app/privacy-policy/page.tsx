import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy | KYROZ-PLUS Plus',
  description: 'Privacy Policy for KYROZ-PLUS Plus platform and services — compliant with the Digital Personal Data Protection Act, 2023.',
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

        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">KYROZ-PLUS Plus Privacy Policy</h1>
        <div className="text-sm text-white/60 mb-4 space-y-1">
          <p>Effective Date: 18 November 2026</p>
          <p>Last Updated: 18 November 2026</p>
        </div>
        <div className="bg-[#d4af37]/10 border border-[#d4af37]/30 rounded-xl p-4 mb-10 text-sm text-[#d4af37]">
          <strong>DPDP Compliance Notice:</strong> This Privacy Policy is updated in accordance with the{' '}
          <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong> of India and the rules thereunder.
          KYROZ-PLUS Technologies Pvt Ltd acts as a <strong>Data Fiduciary</strong> under the DPDP Act.
        </div>

        <div className="space-y-10 text-white/80 leading-relaxed">

          {/* 1. Introduction */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">1. Introduction &amp; Identity of Data Fiduciary</h2>
            <p>
              Welcome to KYROZ-PLUS Plus, a restaurant management and kitchen operating system operated by{' '}
              <strong>KYROZ-PLUS Technologies Pvt Ltd</strong> (hereinafter &quot;KYROZ-PLUS&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;),
              a company incorporated under the laws of India. We are the <strong>Data Fiduciary</strong> as defined under
              the Digital Personal Data Protection Act, 2023 (&quot;DPDP Act&quot;).
            </p>
            <p className="mt-3">
              This Privacy Policy explains how we collect, use, store, process, share, and protect your personal data
              when you use our website, dashboard, mobile applications, AI services, WhatsApp integration, and related
              restaurant management services. By using our services, you provide <strong>free, specific, informed,
              unconditional, and unambiguous consent</strong> to this policy.
            </p>
          </section>

          {/* 2. Personal Data We Collect */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">2. Personal Data We Collect</h2>
            <p>We collect the following categories of personal data solely for specified, lawful purposes:</p>
            <ul className="list-disc list-inside mt-3 space-y-2 pl-2">
              <li><strong>Identity Data:</strong> Name, email address, phone number</li>
              <li><strong>Business Data:</strong> Restaurant name, business address, GST number, menu data, recipes, inventory records</li>
              <li><strong>Transaction Data:</strong> Sales records, order history, payment information (processed by third-party gateways)</li>
              <li><strong>Technical Data:</strong> Device information, IP address, browser type, usage logs, cookies</li>
              <li><strong>Communication Data:</strong> Messages exchanged with our support team or through WhatsApp integration</li>
              <li><strong>AI Interaction Data:</strong> Voice inputs, text queries, and uploaded documents processed through our AI services</li>
            </ul>
            <p className="mt-3">
              We do <strong>not</strong> collect sensitive personal data such as passwords in plain text, biometric data,
              financial account credentials, or health data, unless explicitly required and separately consented to.
            </p>
          </section>

          {/* 3. Purposes & Consent */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">3. Purposes of Processing &amp; Consent</h2>
            <p>
              Under the DPDP Act, 2023, personal data is processed only for the following <strong>specified purposes</strong>
              for which consent is obtained at the time of account creation or feature activation:
            </p>
            <ul className="list-disc list-inside mt-3 space-y-2 pl-2">
              <li>Creating and managing your KYROZ-PLUS Plus account</li>
              <li>Operating the platform and providing AI-powered restaurant tools</li>
              <li>Processing orders and generating billing, KOT, and invoicing</li>
              <li>Sending transactional and service-related notifications (WhatsApp, email)</li>
              <li>Improving platform services and AI model accuracy</li>
              <li>Providing customer support and resolving disputes</li>
              <li>Maintaining security, preventing fraud, and enforcing our Terms of Service</li>
              <li>Complying with legal obligations under Indian law</li>
            </ul>
            <p className="mt-3">
              You may withdraw your consent at any time by writing to us at{' '}
              <a href="mailto:info@KYROZ-PLUSplus.com" className="text-gold hover:underline">info@KYROZ-PLUSplus.com</a>.
              Withdrawal of consent may result in inability to access certain features.
            </p>
          </section>

          {/* 4. WhatsApp Integration */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">4. WhatsApp &amp; Third-Party Integrations</h2>
            <p>
              KYROZ-PLUS Plus integrates with the <strong>WhatsApp Business Platform</strong> (operated by Meta Platforms, Inc.).
              Messages exchanged through our automated services are processed solely to provide requested restaurant
              management services, automate operations, and support customers. Meta&apos;s data practices are governed by
              their separate privacy policy.
            </p>
            <p className="mt-3">
              We also integrate with payment gateways (such as Razorpay), cloud hosting providers, and analytics tools.
              These providers process data as our <strong>Data Processors</strong> under contractual obligations requiring
              them to protect your data in accordance with applicable law.
            </p>
          </section>

          {/* 5. Data Sharing */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">5. Data Sharing &amp; Disclosure</h2>
            <p>
              We do <strong>not sell</strong> your personal data to third parties. Personal data may be shared with:
            </p>
            <ul className="list-disc list-inside mt-3 space-y-2 pl-2">
              <li><strong>Service Providers / Data Processors:</strong> Cloud infrastructure, payment gateways, email services, analytics — bound by data processing agreements</li>
              <li><strong>Meta (WhatsApp):</strong> For WhatsApp Business API integration</li>
              <li><strong>Government Authorities:</strong> Where required by Indian law, court order, or regulatory authority</li>
              <li><strong>Business Transfers:</strong> In the event of merger, acquisition, or sale of assets — with prior notice to you</li>
            </ul>
            <p className="mt-3">
              All third parties are required to maintain the confidentiality and security of your personal data.
            </p>
          </section>

          {/* 6. Cross-Border Data Transfer */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">6. Cross-Border Transfer of Personal Data</h2>
            <p>
              Certain service providers (e.g., cloud hosting, AI model APIs, WhatsApp/Meta) may process data outside India.
              Such transfers are made only to countries or entities that provide adequate data protection, as may be
              notified by the Indian Government under Section 16 of the DPDP Act, 2023, or under appropriate contractual
              safeguards. You consent to such transfers by using our services.
            </p>
          </section>

          {/* 7. Data Security */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">7. Data Security</h2>
            <p>
              We implement reasonable and appropriate technical, administrative, and organizational security measures
              as required under <strong>Section 8(5) of the DPDP Act, 2023</strong>, including:
            </p>
            <ul className="list-disc list-inside mt-3 space-y-2 pl-2">
              <li>256-bit TLS/SSL encrypted data transmission</li>
              <li>Hashed and salted password storage (bcrypt)</li>
              <li>Role-based access controls and session management</li>
              <li>Secure cloud infrastructure with regular backups</li>
              <li>Monitoring and logging for unauthorized access</li>
            </ul>
            <p className="mt-3">
              In the event of a personal data breach that is likely to adversely affect Data Principals, we will notify
              the <strong>Data Protection Board of India</strong> and affected users as required by law.
            </p>
          </section>

          {/* 8. Cookies */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">8. Cookies &amp; Tracking Technologies</h2>
            <p>
              Our website and dashboard use cookies and similar technologies to improve functionality, remember preferences,
              analyze traffic, and enhance user experience. You may control cookie preferences through your browser settings.
              Disabling cookies may affect the functionality of certain features.
            </p>
          </section>

          {/* 9. Rights of Data Principals (DPDP Act) */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">9. Your Rights as a Data Principal</h2>
            <p>Under the <strong>DPDP Act, 2023</strong>, you have the following rights:</p>
            <div className="mt-4 space-y-3">
              {[
                { right: 'Right to Access Information (Section 11)', desc: 'Request a summary of personal data we hold and details of processing activities.' },
                { right: 'Right to Correction &amp; Erasure (Section 12)', desc: 'Request correction of inaccurate or incomplete data, or erasure of data no longer needed for its stated purpose.' },
                { right: 'Right to Grievance Redressal (Section 13)', desc: 'Lodge a complaint with our Grievance Officer and escalate to the Data Protection Board of India if unresolved.' },
                { right: 'Right to Nominate (Section 14)', desc: 'Nominate another individual to exercise your rights in the event of death or incapacity.' },
                { right: 'Right to Withdraw Consent', desc: 'Withdraw consent for processing at any time, subject to legal obligations and service continuity.' },
              ].map(({ right, desc }) => (
                <div key={right} className="bg-white/5 rounded-xl p-4 border border-white/5">
                  <p className="font-semibold text-white text-sm" dangerouslySetInnerHTML={{ __html: right }} />
                  <p className="text-white/60 text-sm mt-1">{desc}</p>
                </div>
              ))}
            </div>
            <p className="mt-4">
              To exercise any of the above rights, write to our Grievance Officer at{' '}
              <a href="mailto:info@KYROZ-PLUSplus.com" className="text-gold hover:underline">info@KYROZ-PLUSplus.com</a>.
              We will respond within <strong>30 days</strong> of receiving your request.
            </p>
          </section>

          {/* 10. Data Retention */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">10. Data Retention</h2>
            <p>
              We retain personal data only for as long as necessary to fulfill the specified purpose for which it was
              collected, or as required by applicable Indian law, regulations, or court orders. Business transaction
              data may be retained for up to <strong>7 years</strong> for accounting and legal compliance purposes.
              Upon account deletion, personal data is erased within <strong>90 days</strong>, unless retention is
              required by law.
            </p>
          </section>

          {/* 11. Children's Privacy */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">11. Children&apos;s Privacy</h2>
            <p>
              Our services are intended for business owners and restaurant professionals and are <strong>not directed
              to children under 18 years of age</strong>. We do not knowingly collect personal data from children.
              Under the DPDP Act, processing of children&apos;s data requires verifiable parental consent. If you believe
              we have inadvertently collected data from a child, please contact us immediately.
            </p>
          </section>

          {/* 12. Grievance Officer */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">12. Grievance Officer</h2>
            <p>
              In accordance with <strong>Section 13 of the DPDP Act, 2023</strong>, and the Information Technology
              (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, we have appointed a Grievance Officer
              to address data-related concerns:
            </p>
            <div className="bg-white/5 p-6 rounded-xl mt-4 border border-white/10">
              <p className="font-semibold text-white">Grievance Officer — KYROZ-PLUS Technologies Pvt Ltd</p>
              <p className="mt-1">Email: <a href="mailto:info@KYROZ-PLUSplus.com" className="text-gold hover:underline">info@KYROZ-PLUSplus.com</a></p>
              <p>Website: <a href="https://KYROZ-PLUSplus.com" className="text-gold hover:underline">https://KYROZ-PLUSplus.com</a></p>
              <p>Phone: <a href="tel:+917887009800" className="text-gold hover:underline">+91 78870 09800</a></p>
              <p className="mt-3 text-white/60 text-sm">Response time: within 30 days of receiving your complaint.</p>
            </div>
          </section>

          {/* 13. Changes */}
          <section>
            <h2 className="text-2xl font-semibold text-gold mb-3">13. Changes to this Policy</h2>
            <p>
              We may update this Privacy Policy from time to time to reflect changes in law, our practices, or services.
              Material changes will be communicated via email or a prominent notice on our platform at least <strong>15 days
              before</strong> they take effect. The updated version will always be available on our website with a
              revised effective date.
            </p>
          </section>

        </div>

        {/* Footer note */}
        <div className="mt-12 pt-8 border-t border-white/10 text-center text-white/40 text-xs">
          <p>© 2026 KYROZ-PLUS Technologies Pvt Ltd. All rights reserved.</p>
          <p className="mt-1">This policy is governed by the laws of the Republic of India.</p>
        </div>
      </div>
    </div>
  );
}
