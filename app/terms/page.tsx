import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPageShell, { LegalTocItem } from '@/components/legal/LegalPageShell';
import { LEGAL_ENTITY } from '@/components/legal/legalConfig';

export const metadata: Metadata = {
  title: 'Terms and Conditions — Phollo',
  description:
    'Terms and Conditions governing the use of Phollo automated forex copy trading tools, Sync Agents, wallets, and Leader strategies.',
};

const TOC: LegalTocItem[] = [
  { id: 'who-we-are', label: '1. Who we are' },
  { id: 'what-phollo-does', label: '2. What Phollo does' },
  { id: 'who-can-use', label: '3. Who can use Phollo' },
  { id: 'account-and-logins', label: '4. Your account and your logins' },
  { id: 'agents-and-fees', label: '5. Agents and fees (for Copiers)' },
  { id: 'phollo-wallet', label: '6. Your Phollo wallet' },
  { id: 'refunds-and-cancelling', label: '7. Refunds and cancelling' },
  { id: 'leaders-and-earnings', label: '8. Leaders and earnings' },
  { id: 'copying-not-guaranteed', label: '9. Copying is not guaranteed' },
  { id: 'what-you-must-not-do', label: '10. What you must not do' },
  { id: 'our-service', label: '11. Our service' },
  { id: 'our-responsibility', label: '12. Our responsibility' },
  { id: 'ending-your-account', label: '13. Ending your account' },
  { id: 'name-and-content', label: '14. Our name and content' },
  { id: 'changes-to-terms', label: '15. Changes to these terms' },
  { id: 'law-and-disputes', label: '16. Law and disputes' },
  { id: 'contact-us', label: '17. Contact us' },
];

export default function TermsPage() {
  return (
    <LegalPageShell
      activePage="terms"
      badge="Terms & Conditions"
      title="Terms and Conditions"
      subtitle="By making an account or using Phollo, you agree to these terms. If you do not agree, please do not use Phollo."
      lastUpdated={LEGAL_ENTITY.lastUpdated}
      toc={TOC}
    >
      {/* 1. Who we are */}
      <section id="who-we-are" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          1. Who we are
        </h2>
        <p>
          Phollo is run by <strong>{LEGAL_ENTITY.companyName}</strong>,{' '}
          <span className="font-mono-nums">{LEGAL_ENTITY.rcNumber}</span>,{' '}
          {LEGAL_ENTITY.address}, {LEGAL_ENTITY.country}. &ldquo;We&rdquo;,
          &ldquo;us&rdquo; and &ldquo;Phollo&rdquo; mean this company.
          &ldquo;You&rdquo; means anyone who uses Phollo.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 2. What Phollo does */}
      <section id="what-phollo-does" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          2. What Phollo does
        </h2>
        <p>Phollo is a copy trading tool for forex.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4">
            <p className="font-display text-sm font-extrabold text-[#0B5B37]">
              Leader
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4F5852]">
              A real trader who makes a Phollo account, connects their MT5
              account with a view-only (investor) password, creates a strategy,
              and sets the monthly price Copiers pay to copy that strategy.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4">
            <p className="font-display text-sm font-extrabold text-[#0B5B37]">
              Copier
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4F5852]">
              A person who wants to copy a Leader and connects their own MT5
              broker account.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4">
            <p className="font-display text-sm font-extrabold text-[#0B5B37]">
              Sync Agent
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4F5852]">
              The tool a Copier pays for. It opens and closes trades on the
              Copier&apos;s own MT5 account to match the trades of the Leader
              the Copier chose.
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-[#D8E9DF] bg-[#F1F8F4] p-4 text-xs leading-relaxed text-[#2D503F]">
          <strong className="text-[#0B5B37]">Important:</strong> Phollo is not a
          broker, a bank or a fund manager. We do not hold your trading money.
          Your trading money stays with your own broker, in your own MT5
          account. We do not give financial advice. Nothing on Phollo tells you
          to buy or sell anything.
        </div>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 3. Who can use Phollo */}
      <section id="who-can-use" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          3. Who can use Phollo
        </h2>
        <p>You must:</p>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>be 18 or older;</li>
          <li>
            be allowed by the law where you live to trade forex and use a
            service like this;
          </li>
          <li>have your own account with a broker that supports MT5;</li>
          <li>give us true information, and keep it up to date;</li>
          <li>keep to one Phollo account per person.</li>
        </ul>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 4. Your account and your logins */}
      <section id="account-and-logins" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          4. Your account and your logins
        </h2>
        <p>
          Keep your Phollo password safe. You are responsible for what happens
          on your account. Tell us at once if someone else got into it.
        </p>
        <p>
          <strong>Leaders</strong> give us the investor (view-only) password
          only. Never give us your trading password. With a view-only password
          we can see your trades. We cannot place, change or close any.
        </p>
        <p>
          <strong>Copiers</strong> give us the MT5 broker server, login ID, and
          master password that the Agent needs to place trades on their account.
          We keep these details encrypted (AES-256-GCM) and only use them to run
          your Agent. You can take our access away at any time by disconnecting
          your account in Phollo or by changing your MT5 password.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 5. Agents and fees (for Copiers) */}
      <section id="agents-and-fees" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          5. Agents and fees (for Copiers)
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>
            An Agent costs <strong className="font-mono-nums">$10</strong> to
            buy.
          </li>
          <li>
            Each Agent costs <strong className="font-mono-nums">$10</strong>{' '}
            every month (30 days) to keep running.
          </li>
          <li>
            For now, one account can have up to{' '}
            <strong className="font-mono-nums">3</strong> Agents. We can change
            this limit and will tell you first.
          </li>
          <li>
            Each Agent copies one Leader&apos;s strategy at a time. To copy a
            strategy, a Copier also pays the monthly price the Leader set. The
            Agent fee and the Leader&apos;s price are two separate payments.
          </li>
          <li>
            Fees are in US dollars and paid from your Phollo wallet. Any
            applicable taxes or payment partner charges are shown at checkout.
          </li>
          <li>
            If your wallet cannot pay a monthly fee (the Agent fee or the
            Leader&apos;s price), the Agent stops. Trades that are already open
            stay open on your own account. You must manage or close them
            yourself.
          </li>
          <li>
            We will tell you at least 30 days before we change a platform price.
          </li>
        </ul>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 6. Your Phollo wallet */}
      <section id="phollo-wallet" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          6. Your Phollo wallet
        </h2>
        <p>
          You add money to your wallet using card or bank transfer through our
          payment partner ({LEGAL_ENTITY.paymentPartner}).
        </p>
        <p>
          The wallet is only for paying Agent fees and the prices Leaders set.
          It is not a bank account. It earns no interest. You cannot send it to
          other people.
        </p>
        <p>
          Unused wallet money may be requested for return only in line with our
          refund and wallet review process by contacting{' '}
          <span className="font-semibold text-[#0B5B37]">
            {LEGAL_ENTITY.supportEmail}
          </span>
          .
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 7. Refunds and cancelling */}
      <section id="refunds-and-cancelling" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          7. Refunds and cancelling
        </h2>
        <p>
          You can stop copying a Leader or stop an Agent at any time. Stopping a
          Leader subscription disconnects that Leader immediately and frees up
          your Agent slot for the remainder of its paid month, and we do not
          take the next month&apos;s fee.
        </p>
        <p>
          Fees for an Agent that has started working are not refundable. The
          same goes for a Leader&apos;s monthly price once that 30-day cycle has
          started.
        </p>
        <p>
          If we fail to give you the service because of our own fault (for
          example, your Agent could not connect because of a Phollo error), we
          will fix it, give you credit, or refund the fee.
        </p>
        <p className="font-semibold text-[#111614]">
          Money lost in trading is never refunded by Phollo.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 8. Leaders and earnings */}
      <section id="leaders-and-earnings" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          8. Leaders and earnings
        </h2>
        <p>
          A Leader sets the monthly price Copiers pay to copy their strategy,
          for example <span className="font-mono-nums font-bold">$50</span> a
          month. When a Copier pays, Phollo keeps{' '}
          <strong className="font-mono-nums">10%</strong> and the Leader keeps{' '}
          <strong className="font-mono-nums">90%</strong>. On{' '}
          <span className="font-mono-nums">$50</span>, Phollo keeps{' '}
          <span className="font-mono-nums">$5</span> and the Leader keeps{' '}
          <span className="font-mono-nums">$45</span>. Agent fees (
          <span className="font-mono-nums">$10</span> to buy,{' '}
          <span className="font-mono-nums">$10</span> a month) are separate and
          belong to Phollo.
        </p>
        <p>
          Leaders can withdraw settled earnings from their Earnings dashboard to
          their designated payout bank account. A Leader is only paid for
          Copiers who actively paid and subscribed in that period. If a Leader
          changes their monthly price, existing Copiers receive advance notice
          before any renewal at the new price.
        </p>
        <p>
          If a payment is refunded or reversed, we can take that money back from
          the Leader&apos;s earnings.
        </p>
        <p>
          Leaders must connect a real account, not a demo account. They must not
          fake or hide results, trade just to hurt Copiers, or promise profit to
          anyone.
        </p>
        <p>
          A Leader is not our employee, agent or adviser. A Leader&apos;s
          trading is their own decision.
        </p>
        <p>
          Leaders agree that we may show their handle, results, statistics and
          trades to other users.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 9. Copying is not guaranteed */}
      <section id="copying-not-guaranteed" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          9. Copying is not guaranteed
        </h2>
        <div className="space-y-2 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-4 text-xs leading-relaxed text-[#5E521C]">
          <p className="font-extrabold text-[#111614]">
            Past results do not promise future results.
          </p>
          <p>
            Copied trades can open late, at a different price, or in a different
            size. Some can fail. This can happen because of your broker, your
            internet, the market, your margin, or our systems.
          </p>
          <p>
            Your results will not be the same as the Leader&apos;s. You can lose
            some or all of your money. You choose who to copy and how much to
            risk. Read our{' '}
            <Link
              href="/risk-warning"
              className="font-extrabold text-[#0B5B37] underline underline-offset-2"
            >
              Risk Warning
            </Link>{' '}
            before you start.
          </p>
        </div>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 10. What you must not do */}
      <section id="what-you-must-not-do" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          10. What you must not do
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#C93B2B]">
          <li>
            Use Phollo for anything illegal, including fraud or money
            laundering.
          </li>
          <li>Give false information or pretend to be someone else.</li>
          <li>Share your account, or use someone else&apos;s.</li>
          <li>
            Try to break, copy or reverse-engineer Phollo, or put in harmful
            code.
          </li>
          <li>Use bots or scrapers to take data from Phollo.</li>
          <li>
            Mislead other users, for example by posting fake results or false
            promises.
          </li>
        </ul>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 11. Our service */}
      <section id="our-service" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          11. Our service
        </h2>
        <p>
          We work hard to keep Phollo running, but we cannot promise it will
          always be on or free of errors. Phollo depends on other companies,
          like your broker, MT5 and your internet provider. We may stop Phollo
          for repairs or updates.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 12. Our responsibility */}
      <section id="our-responsibility" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          12. Our responsibility
        </h2>
        <p>To the fullest extent the law allows:</p>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-[#0B5B37]">
          <li>
            We are not responsible for your trading losses, a Leader&apos;s
            decisions, or problems caused by your broker, MT5 or your internet.
          </li>
          <li>
            We are not responsible for late, missed or different trades, unless
            they were caused by our gross negligence or our deliberate
            wrongdoing.
          </li>
          <li>
            If we are responsible to you for something, the most we will pay is
            the fees you paid us in the last 3 months.
          </li>
          <li>
            Nothing in these terms removes any right that the law says you must
            keep.
          </li>
        </ul>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 13. Ending your account */}
      <section id="ending-your-account" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          13. Ending your account
        </h2>
        <p>You can close your account at any time.</p>
        <p>
          We can pause or close your account if you break these terms, if we
          think there is fraud, if the law requires it, or if fees are not paid.
        </p>
        <p>
          When an account closes, Agents stop. Trades already open stay on your
          own broker account.
        </p>
        <p>
          What we do with your data is explained in our{' '}
          <Link
            href="/privacy"
            className="font-bold text-[#0B5B37] underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 14. Our name and content */}
      <section id="name-and-content" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          14. Our name and content
        </h2>
        <p>
          The Phollo name, logo, website and app belong to us. You may use them
          only to use Phollo. You may not copy them or use them to look like us.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 15. Changes to these terms */}
      <section id="changes-to-terms" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          15. Changes to these terms
        </h2>
        <p>
          We may change these terms. For big changes we will tell you by email
          or in the app at least 30 days before. If you keep using Phollo after
          that, you accept the new terms.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 16. Law and disputes */}
      <section id="law-and-disputes" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          16. Law and disputes
        </h2>
        <p>
          These terms follow the laws of the Federal Republic of Nigeria. If we
          have a problem, please contact us first and give us 30 days to fix it.
          If we cannot agree, the courts of {LEGAL_ENTITY.jurisdictionState} can
          decide it.
        </p>
      </section>

      <hr className="border-[#F1ECE1]" />

      {/* 17. Contact us */}
      <section id="contact-us" className="scroll-mt-28 space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#111614]">
          17. Contact us
        </h2>
        <div className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 text-sm">
          <p>
            <strong>Email:</strong>{' '}
            <span className="font-semibold text-[#0B5B37]">
              {LEGAL_ENTITY.supportEmail}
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
