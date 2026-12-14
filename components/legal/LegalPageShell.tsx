import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import LandingBrand from '@/components/landing/LandingBrand';
import Footer from '@/components/landing/Footer';
import { LEGAL_PAGES, LegalPageId } from './legalConfig';

export interface LegalTocItem {
  id: string;
  label: string;
}

interface LegalPageShellProps {
  activePage: LegalPageId;
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  variant?: 'forest' | 'warning';
  toc: LegalTocItem[];
  children: React.ReactNode;
}

function renderPageIcon(page: LegalPageId) {
  switch (page) {
    case 'terms':
      return <Scale className="size-3.5 text-[#F7C948]" />;
    case 'privacy':
      return <ShieldCheck className="size-3.5 text-[#F7C948]" />;
    case 'risk-warning':
      return <AlertTriangle className="size-3.5 text-[#F7C948]" />;
  }
}

export default function LegalPageShell({
  activePage,
  badge,
  title,
  subtitle,
  lastUpdated,
  variant = 'forest',
  toc,
  children,
}: LegalPageShellProps) {
  const isWarning = variant === 'warning';

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E7E2D5] bg-[#FAF7F0]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <LandingBrand />
            <span className="hidden rounded-full bg-[#EFEAD8] px-2.5 py-0.5 text-[11px] font-bold text-[#5E521C] sm:inline-flex">
              Legal
            </span>
          </div>

          {/* Desktop Document Switcher */}
          <nav
            aria-label="Legal documents"
            className="hidden items-center gap-1 rounded-full bg-[#EFEAD8] p-1 md:flex"
          >
            {LEGAL_PAGES.map((item) => {
              const active = item.id === activePage;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#0B5B37] text-white shadow-xs'
                      : 'text-[#4B554F] hover:text-[#111614]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-3.5 py-2 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Phollo</span>
          </Link>
        </div>

        {/* Mobile Document Switcher */}
        <div className="border-t border-[#EAE4D7] bg-[#FAF7F0] px-4 py-2 md:hidden">
          <nav
            aria-label="Legal documents mobile"
            className="grid grid-cols-3 gap-1.5 rounded-full bg-[#EFEAD8] p-1"
          >
            {LEGAL_PAGES.map((item) => {
              const active = item.id === activePage;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center justify-center rounded-full px-2 py-1.5 text-center text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-[#0B5B37] text-white shadow-xs'
                      : 'text-[#4B554F] hover:text-[#111614]'
                  }`}
                >
                  {item.shortLabel}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        {/* Hero Banner */}
        <section
          className={`relative overflow-hidden rounded-[28px] px-6 py-7 text-white shadow-xs sm:px-9 sm:py-9 ${
            isWarning
              ? 'bg-[#111614] border border-[#2C2420]'
              : 'bg-[#0B5B37]'
          }`}
        >
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -right-12 -top-12 size-44 rounded-full ${
              isWarning ? 'bg-[#C93B2B]/20' : 'bg-white/8'
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-16 left-1/3 size-40 rounded-full ${
              isWarning ? 'bg-[#F7C948]/10' : 'bg-[#F7C948]/12'
            }`}
          />

          <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[11px] font-bold text-white/95">
                {renderPageIcon(activePage)}
                <span>{badge}</span>
              </div>

              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {title}
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-[15px]">
                {subtitle}
              </p>
            </div>

            <div className="shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1.5 font-mono-nums text-xs font-semibold text-white/90">
                <FileText className="size-3.5 text-[#F7C948]" />
                <span>Last updated: {lastUpdated}</span>
              </span>
            </div>
          </div>
        </section>

        {/* Mobile Quick Jump */}
        {toc.length > 0 && (
          <details className="mt-5 rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs lg:hidden">
            <summary className="cursor-pointer list-none font-display text-sm font-extrabold text-[#111614] flex items-center justify-between">
              <span>Jump to a section</span>
              <span className="text-xs font-semibold text-[#0B5B37]">
                {toc.length} sections
              </span>
            </summary>
            <ol className="mt-3 grid grid-cols-1 gap-1.5 border-t border-[#F1ECE1] pt-3 sm:grid-cols-2">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="block rounded-lg px-2 py-1 text-xs font-medium text-[#4F5852] transition-colors hover:bg-[#FAF7F0] hover:text-[#0B5B37]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ol>
          </details>
        )}

        {/* Two-Column Reading Layout */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Desktop Sticky Sidebar TOC */}
          {toc.length > 0 && (
            <aside className="hidden lg:sticky lg:top-24 lg:col-span-4 lg:block xl:col-span-3">
              <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
                <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#6B726D]">
                  Contents
                </p>
                <nav
                  aria-label="Table of contents"
                  className="mt-3 max-h-[62vh] space-y-1 overflow-y-auto pr-1"
                >
                  {toc.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="block rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#4F5852] transition-colors hover:bg-[#FAF7F0] hover:font-semibold hover:text-[#0B5B37]"
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>

                <div className="mt-4 border-t border-[#F1ECE1] pt-4">
                  <p className="text-[11px] font-bold text-[#6B726D]">
                    Related documents
                  </p>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {LEGAL_PAGES.filter((p) => p.id !== activePage).map((p) => (
                      <Link
                        key={p.id}
                        href={p.href}
                        className="inline-flex items-center justify-between rounded-xl bg-[#FAF7F0] px-3 py-2 text-xs font-bold text-[#0B5B37] transition-colors hover:bg-[#E5F4EC]"
                      >
                        <span>{p.label}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          )}

          {/* Document Body Card */}
          <article
            className={`rounded-[28px] border border-[#E7E1D3] bg-white p-6 shadow-xs sm:p-8 lg:p-10 ${
              toc.length > 0 ? 'lg:col-span-8 xl:col-span-9' : 'lg:col-span-12'
            }`}
          >
            <div className="space-y-8 text-[14.5px] leading-7 text-[#2E3632]">
              {children}
            </div>
          </article>
        </div>
      </main>

      <Footer />
    </div>
  );
}
