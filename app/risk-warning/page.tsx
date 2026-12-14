import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertTriangle,
  Ban,
  Bot,
  Compass,
  Scale,
  ShieldAlert,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import LegalPageShell, { LegalTocItem } from '@/components/legal/LegalPageShell';
import { LEGAL_ENTITY } from '@/components/legal/legalConfig';

export const metadata: Metadata = {
  title: 'Risk Warning — Phollo',
  description:
    'Important forex and copy trading risk warning for Phollo users. Trading has risk and you can lose some or all of your money.',
};

const RISK_ITEMS = [
  {
    id: 'forex-risk',
    title: 'Forex is risky',
    icon: TrendingDown,
    body: 'Prices can move fast. Many forex traders lose money. If your broker gives leverage, losses can be bigger than you expect.',
  },
  {
    id: 'copying-risk',
    title: 'Copying does not remove risk',
    icon: ShieldAlert,
    body: 'When you copy a Leader, you take on the same risk as they do. If they lose, you lose too.',
  },
  {
    id: 'past-results',
    title: 'Past results do not promise the future',
    icon: TrendingDown,
    body: 'A Leader who did well last month can lose next month. Drawdown shows how far a Leader’s account fell before. It does not say how far it can fall.',
  },
  {
    id: 'results-differ',
    title: 'Your results will differ',
    icon: Compass,
    body: 'Your trades can open late, at a different price, or in a different size. Some can fail. This can happen because of your broker, your margin, spreads, your internet, or the market.',
  },
  {
    id: 'afford-to-lose',
    title: 'Only trade money you can afford to lose',
    icon: Wallet,
    body: 'Do not use money you need for rent, school fees, food or bills.',
  },
  {
    id: 'your-choice',
    title: 'You choose',
    icon: Scale,
    body: 'You pick the Leader, the number of Agents and how much to risk. Check your account often. A higher price does not mean a better Leader.',
  },
  {
    id: 'agent-stops',
    title: 'If an Agent stops, your trades stay open',
    icon: Bot,
    body: 'This happens if you stop copying, if the monthly fee is not paid, or if there is a fault. Open trades stay on your own account until they close. You must watch them and close them yourself if you want to.',
  },
  {
    id: 'not-adviser',
    title: 'Phollo is not a broker or an adviser',
    icon: Ban,
    body: 'We do not give financial advice. Leaders are not our advisers. Nothing on Phollo is a promise of profit.',
  },
  {
    id: 'scams',
    title: 'Beware of scams',
    icon: AlertTriangle,
    body: 'Phollo will never promise you profit. Phollo will never ask a Leader for a trading password, only a view-only one. If anyone says they can guarantee returns, stay away.',
  },
  {
    id: 'rules-change',
    title: 'Rules can change',
    icon: Scale,
    body: 'The rules on online forex in Nigeria can change. You are responsible for checking that trading forex and using copy trading tools is permitted where you live.',
  },
] as const;

const TOC: LegalTocItem[] = RISK_ITEMS.map((item, idx) => ({
  id: item.id,
  label: `${idx + 1}. ${item.title}`,
}));

export default function RiskWarningPage() {
  return (
    <LegalPageShell
      activePage="risk-warning"
      badge="Important Disclosure"
      title="Risk Warning"
      subtitle="Trading has risk. You can lose some or all of your money. Please read this carefully before you use Phollo."
      lastUpdated={LEGAL_ENTITY.lastUpdated}
      variant="warning"
      toc={TOC}
    >
      {/* Top Critical Callout */}
      <div className="flex items-start gap-3.5 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#C93B2B] text-white">
          <AlertTriangle className="size-4.5" />
        </span>
        <div className="space-y-1 text-sm">
          <p className="font-display font-extrabold text-[#111614]">
            High risk of losing money rapidly
          </p>
          <p className="text-xs leading-relaxed text-[#7F231A]">
            Leveraged forex trading carries a high level of risk and may not be
            suitable for everyone. Never trade or copy with money you cannot
            afford to lose.
          </p>
        </div>
      </div>

      {/* Numbered Risk Points */}
      <div className="space-y-4">
        {RISK_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <section
              key={item.id}
              id={item.id}
              className="scroll-mt-28 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-5 transition-colors"
            >
              <div className="flex items-start gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#C93B2B] border border-[#E7E1D3]">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-[#111614]">
                    {idx + 1}. {item.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3C4540]">
                    {item.body}
                  </p>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Closing Independent Advice Banner */}
      <div className="rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-5">
        <p className="font-display text-sm font-extrabold text-[#111614]">
          Not sure if copy trading is right for you?
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#5E521C]">
          If you are not sure, speak to a licensed financial adviser before you
          start. Please also review our{' '}
          <Link
            href="/terms"
            className="font-extrabold text-[#0B5B37] underline underline-offset-2"
          >
            Terms and Conditions
          </Link>{' '}
          and{' '}
          <Link
            href="/privacy"
            className="font-extrabold text-[#0B5B37] underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </LegalPageShell>
  );
}
