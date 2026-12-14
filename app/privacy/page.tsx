import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPageShell, { LegalTocItem } from '@/components/legal/LegalPageShell';
import { LEGAL_ENTITY } from '@/components/legal/legalConfig';

export const metadata: Metadata = {
  title: 'Privacy Policy — Phollo',
  description:
    'How Phollo collects, uses, protects, and deletes personal data under the Nigeria Data Protection Act 2023.',
};

const TOC: LegalTocItem[] = [
  { id: 'data-controller', label: '1. Who is responsible for your data' },
  { id: 'what-we-collect', label: '2. What we collect' },
  { id: 'how-we-use-it', label: '3. How we use it' },
  { id: 'lawful-basis', label: '4. Why the law lets us do this' },
  { id: 'who-can-see', label: '5. Who can see your information' },
  { id: 'where-data-kept', label: '6. Where your data is kept' },
  { id: 'retention', label: '7. How long we keep it' },
  { id: 'security', label: '8. How we protect it' },
  { id: 'your-rights', label: '9. Your rights' },
  { id: 'under-18', label: '10. Under 18' },
  { id: 'cookies', label: '11. Cookies' },
  { id: 'changes', label: '12. Changes' },
  { id: 'contact-us', label: '13. Contact us' },
];

const DATA_COLLECTED = [
  {
    category: 'About you',
    examples:
      'Name, email, phone number, country, password (stored scrambled, never as plain text), date of birth to check your age',
    purpose: 'To make your account, keep it safe, and contact you',
  },
  {
    category: 'Your MT5 account',
    examples:
      'Account number, broker and server, balance, open and closed trades. For Copiers: the login the Agent needs, kept encrypted',
    purpose: 'To show your results and trades, and to run your Agent',
  },
  {
    category: 'Your Leader profile',
    examples: 'Handle, picture, short bio, trading results and statistics',
    purpose: 'To show Leaders to Copiers and build the leaderboard',
  },
  {
    category: 'Payments',
    examples:
      'Amounts, dates, wallet history, payment reference from our payment partner. We do not store your card number',
    purpose: 'To take fees, pay Leaders, keep records, and stop fraud',
  },
  {
    category: 'How you use Phollo',
    examples: 'Device, browser, IP address, pages you view, errors, login times',
    purpose: 'To keep Phollo safe, fix bugs, and make it better',
  },
  {
    category: 'Support',
    examples: 'Messages you send us',
    purpose: 'To help you',
  },
  {
    category: 'ID checks (where required)',
    examples: 'ID type and number, BVN or NIN, selfie (only if requested)',
    purpose: 'To follow the law and stop fraud',
  },
];

export default function PrivacyPage() {
  return (
    <LegalPageShell
      activePage="privacy"
      badge="Privacy Policy · NDPA 2023"
      title="Privacy Policy"
      subtitle="This policy explains what personal information Phollo collects, why, and what you can do about it. It follows the Nigeria Data Protection Act 2023."
      lastUpdated={LEGAL_ENTITY.lastUpdated}
      toc={TOC}
    >
      {/* 1. Data controller */}
      <section id="data-controller" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          1. Who is responsible for your data
        </h2>
        <p>
          <strong>{LEGAL_ENTITY.companyName}</strong>,{' '}
          <span className="font-mono-nums">{LEGAL_ENTITY.rcNumber}</span>,{' '}
          {LEGAL_ENTITY.address}, {LEGAL_ENTITY.country}, is the &ldquo;data
          controller&rdquo;.
        </p>
        <p>
          Privacy questions:{' '}
          <span className="font-semibold text-[#0B5B37]">
            {LEGAL_ENTITY.privacyEmail}
          </span>
          .
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 2. What we collect */}
      <section id="what-we-collect" className="scroll-mt-28 space-y-4">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          2. What we collect
        </h2>

        {/* Desktop table */}
        <div className="hidden overflow-hidden rounded-2xl border border-[#E7E1D3] md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E1D3] bg-[#FAF7F0] text-[#111614]">
                <th className="w-1/4 px-4 py-3 font-display font-extrabold">
                  What we collect
                </th>
                <th className="w-2/5 px-4 py-3 font-display font-extrabold">
                  Examples
                </th>
                <th className="px-4 py-3 font-display font-extrabold">
                  Why we need it
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE1] bg-white">
              {DATA_COLLECTED.map((row) => (
                <tr key={row.category} className="align-top">
                  <td className="px-4 py-3.5 font-bold text-[#0B5B37]">
                    {row.category}
                  </td>
                  <td className="px-4 py-3.5 leading-relaxed text-[#2E3632]">
                    {row.examples}
                  </td>
                  <td className="px-4 py-3.5 leading-relaxed text-[#4F5852]">
                    {row.purpose}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile stacked cards */}
        <div className="space-y-3 md:hidden">
          {DATA_COLLECTED.map((row) => (
            <div
              key={row.category}
              className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 text-xs"
            >
              <p className="font-display text-sm font-extrabold text-[#0B5B37]">
                {row.category}
              </p>
              <p className="mt-2 leading-relaxed text-[#2E3632]">
                <strong className="text-[#111614]">Examples:</strong>{' '}
                {row.examples}
              </p>
              <p className="mt-1.5 leading-relaxed text-[#4F5852]">
                <strong className="text-[#111614]">Why we need it:</strong>{' '}
                {row.purpose}
              </p>
            </div>
          ))}
        </div>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 3. How we use it */}
      <section id="how-we-use-it" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          3. How we use it
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>
            To run Phollo: connect accounts, show trades, run Agents, take and
            pay fees.
          </li>
          <li>To keep Phollo safe and stop fraud.</li>
          <li>To contact you about your account, payments and changes.</li>
          <li>To follow the law and answer authorities when we must.</li>
          <li>To fix problems and improve Phollo.</li>
          <li>To send you news and offers, only if you said yes.</li>
        </ul>
        <div className="rounded-2xl border border-[#D8E9DF] bg-[#F1F8F4] px-4 py-3 text-xs font-extrabold text-[#0B5B37]">
          We do not sell your personal information.
        </div>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 4. Lawful basis */}
      <section id="lawful-basis" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          4. Why the law lets us do this
        </h2>
        <p>Under the Nigeria Data Protection Act 2023 we use your data because:</p>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>
            <strong>Contract:</strong> we need it to give you the service you
            signed up for.
          </li>
          <li>
            <strong>Consent:</strong> you said yes, for example to marketing.
            You can take it back at any time.
          </li>
          <li>
            <strong>Legal duty:</strong> the law requires it, for example
            keeping payment records.
          </li>
          <li>
            <strong>Legitimate interest:</strong> keeping Phollo safe and
            improving it, where this does not harm your rights.
          </li>
        </ul>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 5. Who can see your information */}
      <section id="who-can-see" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          5. Who can see your information
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>
            Everyone can see a Leader&apos;s handle, picture, bio, results and
            trades.
          </li>
          <li>
            Leaders can see the name/masked identifier of Copiers who copy them
            and the date they joined. They cannot see a Copier&apos;s MT5
            balance or individual trades.
          </li>
          <li>
            The leaderboard shows handles and performance results. Copiers
            appear on it only in privacy-protected form or when opted in.
          </li>
          <li>
            Companies that help us run Phollo: hosting and servers, payments (
            {LEGAL_ENTITY.paymentPartner}), email and messaging providers, and
            analytics. They may only use your data to do their job for us.
          </li>
          <li>Authorities, when the law says we must share.</li>
          <li>
            A new owner, if Phollo is sold or merged. We will tell you first.
          </li>
        </ul>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 6. Where your data is kept */}
      <section id="where-data-kept" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          6. Where your data is kept
        </h2>
        <p>
          Our servers may be located {LEGAL_ENTITY.hostingRegion}. When your
          data leaves Nigeria, we make sure the other side protects it as the
          Nigeria Data Protection Act requires.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 7. How long we keep it */}
      <section id="retention" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          7. How long we keep it
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>While your account is open.</li>
          <li>
            After you close it, we keep payment and account records for{' '}
            <strong>{LEGAL_ENTITY.recordRetentionYears}</strong> because the law
            and our accountants need them.
          </li>
          <li>
            Your MT5 login details are deleted when you disconnect your account,
            or within <strong>{LEGAL_ENTITY.mt5DeletionWindow}</strong> of
            closing it.
          </li>
          <li>
            After that, we delete your data or remove your name from it.
          </li>
        </ul>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 8. How we protect it */}
      <section id="security" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          8. How we protect it
        </h2>
        <p>
          We encrypt MT5 login details and passwords. We limit who on our team
          can see your data. We watch for attacks. No system is 100% safe, so
          please use a strong, unique password.
        </p>
        <p>
          If there is a data breach that puts your rights at risk, we will tell
          the Nigeria Data Protection Commission within 72 hours, as the law
          says. If the risk to you is high, we will also tell you without delay.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 9. Your rights */}
      <section id="your-rights" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          9. Your rights
        </h2>
        <p>You can ask us to:</p>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>show you the data we hold about you, and where we got it;</li>
          <li>correct data that is wrong;</li>
          <li>delete your data;</li>
          <li>pause (restrict) how we use it;</li>
          <li>
            stop using it for marketing, or for any use based on our legitimate
            interest;
          </li>
          <li>
            give you your data in a form you can move to another service;
          </li>
          <li>take back your consent, at any time.</li>
        </ul>
        <p>
          Email{' '}
          <span className="font-semibold text-[#0B5B37]">
            {LEGAL_ENTITY.privacyEmail}
          </span>
          . We will answer within {LEGAL_ENTITY.privacyResponseWindow}. You also
          have the right to complain to the Nigeria Data Protection Commission
          (NDPC) at{' '}
          <a
            href="https://ndpc.gov.ng"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#0B5B37] underline underline-offset-2"
          >
            ndpc.gov.ng
          </a>
          .
        </p>
        <p>
          Your Agent places trades automatically, but only because you chose a
          Leader and turned the Agent on. You can stop it at any time.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 10. Under 18 */}
      <section id="under-18" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          10. Under 18
        </h2>
        <p>
          Phollo is only for people aged 18 and over. We do not knowingly
          collect data from anyone under 18. If we find that we have, we will
          delete it.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 11. Cookies */}
      <section id="cookies" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          11. Cookies
        </h2>
        <p>
          We use cookies and similar tools to keep you signed in, keep Phollo
          safe, and see how it is used. You can block cookies in your browser,
          but some parts of Phollo may stop working.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 12. Changes */}
      <section id="changes" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          12. Changes
        </h2>
        <p>
          We may update this policy. For big changes we will tell you by email
          or in the app before they start. See also our{' '}
          <Link
            href="/terms"
            className="font-bold text-[#0B5B37] underline underline-offset-2"
          >
            Terms and Conditions
          </Link>
          .
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 13. Contact us */}
      <section id="contact-us" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          13. Contact us
        </h2>
        <div className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 text-sm">
          <p>
            <strong>Privacy email:</strong>{' '}
            <span className="font-semibold text-[#0B5B37]">
              {LEGAL_ENTITY.privacyEmail}
            </span>
          </p>
          <p className="mt-1">
            <strong>Address:</strong> {LEGAL_ENTITY.address},{' '}
            {LEGAL_ENTITY.country}
          </p>
        </div>
      </section>
    </LegalPageShell>
  );
}
