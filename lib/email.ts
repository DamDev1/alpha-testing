import crypto from 'crypto';
import { Resend } from 'resend';
import { UserRole } from '@/types';

const DEFAULT_RESEND_FROM = 'AlphaSync <onboarding@resend.dev>';

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

export function verifyOtpHash(otp: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtp(otp), 'utf8');
  const expected = Buffer.from(String(expectedHash || '').trim(), 'utf8');
  if (actual.length === 0 || actual.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAppBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

function wrapEmailLayout(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  accentColor?: string;
}): string {
  const accent = params.accentColor || '#00f576';
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; background: #0b0f17; color: #f1f5f9; border-radius: 16px; border: 1px solid #1e293b;">
      <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: ${accent}; margin-bottom: 10px;">
        ${escapeHtml(params.eyebrow)}
      </div>
      <h2 style="color: #ffffff; margin: 0 0 14px 0; font-size: 22px; line-height: 1.3;">
        ${escapeHtml(params.heading)}
      </h2>
      <div style="font-size: 14px; line-height: 1.65; color: #cbd5e1;">
        ${params.bodyHtml}
      </div>
      <hr style="border: none; border-top: 1px solid #1e293b; margin: 24px 0 16px 0;" />
      <p style="font-size: 11px; line-height: 1.5; color: #64748b; margin: 0;">
        AlphaSync Automated MT5 Copy Trading &bull; Live Verified Traders &bull; 30-Day Win-Guarantee Escrow
      </p>
    </div>
  `;
}

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  delivered: boolean;
  via: 'resend' | 'none';
  error?: string;
}

export async function sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
  const to = params.to.toLowerCase().trim();
  if (!to) {
    return { delivered: false, via: 'none', error: 'Recipient email is required.' };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) {
    console.warn('[AlphaSync Resend] RESEND_API_KEY is not configured; email skipped.');
    return { delivered: false, via: 'none', error: 'RESEND_API_KEY is not configured.' };
  }

  const resend = new Resend(resendKey);
  const configuredFrom = process.env.EMAIL_FROM?.trim() || DEFAULT_RESEND_FROM;

  const attempt = await resend.emails.send({
    from: configuredFrom,
    to: [to],
    subject: params.subject,
    html: params.html,
    ...(params.text ? { text: params.text } : {}),
  });

  if (!attempt.error) {
    return { delivered: true, via: 'resend' };
  }

  // Retry once with Resend's default verified sender if a custom EMAIL_FROM domain failed verification
  if (configuredFrom !== DEFAULT_RESEND_FROM) {
    const fallbackAttempt = await resend.emails.send({
      from: DEFAULT_RESEND_FROM,
      to: [to],
      subject: params.subject,
      html: params.html,
      ...(params.text ? { text: params.text } : {}),
    });

    if (!fallbackAttempt.error) {
      return { delivered: true, via: 'resend' };
    }

    console.error('[AlphaSync Resend Error]:', fallbackAttempt.error);
    return {
      delivered: false,
      via: 'resend',
      error: fallbackAttempt.error.message,
    };
  }

  console.error('[AlphaSync Resend Error]:', attempt.error);
  return {
    delivered: false,
    via: 'resend',
    error: attempt.error.message,
  };
}

export async function sendVerificationOtpEmail(params: {
  to: string;
  name: string;
  role: UserRole;
  otp: string;
}): Promise<SendEmailResult> {
  const roleLabel = params.role === 'TRADER' ? 'Real Trader' : 'Copy Trader';
  const html = wrapEmailLayout({
    eyebrow: 'Email Verification',
    heading: 'Verify your AlphaSync account',
    bodyHtml: `
      <p style="margin: 0 0 14px 0;">Hi ${escapeHtml(params.name)},</p>
      <p style="margin: 0 0 18px 0;">
        Enter the 6-digit verification code below to activate your <strong>${escapeHtml(roleLabel)}</strong> account:
      </p>
      <div style="background: #111827; border: 1px solid #334155; border-radius: 12px; padding: 18px; text-align: center; margin: 18px 0;">
        <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.35em; color: #00f576;">
          ${escapeHtml(params.otp)}
        </span>
      </div>
      <p style="margin: 0; font-size: 12px; color: #94a3b8;">
        This code expires in 15 minutes. If you did not create an AlphaSync account, you can safely ignore this email.
      </p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `[AlphaSync] Your ${roleLabel} Verification Code: ${params.otp}`,
    html,
    text: `Your AlphaSync verification code is ${params.otp}. It expires in 15 minutes.`,
  });
}

export async function sendPasswordResetOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
}): Promise<SendEmailResult> {
  const html = wrapEmailLayout({
    eyebrow: 'Password Reset',
    heading: 'Reset your AlphaSync password',
    accentColor: '#fca311',
    bodyHtml: `
      <p style="margin: 0 0 14px 0;">Hi ${escapeHtml(params.name)},</p>
      <p style="margin: 0 0 18px 0;">
        We received a request to reset your password. Use this 6-digit security code on the reset page:
      </p>
      <div style="background: #111827; border: 1px solid #334155; border-radius: 12px; padding: 18px; text-align: center; margin: 18px 0;">
        <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.35em; color: #fca311;">
          ${escapeHtml(params.otp)}
        </span>
      </div>
      <p style="margin: 0; font-size: 12px; color: #94a3b8;">
        This code expires in 15 minutes. If you did not request a password reset, please secure your account.
      </p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `[AlphaSync] Password Reset Code: ${params.otp}`,
    html,
    text: `Your AlphaSync password reset code is ${params.otp}. It expires in 15 minutes.`,
  });
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
  role: UserRole;
}): Promise<SendEmailResult> {
  const isTrader = params.role === 'TRADER';
  const baseUrl = getAppBaseUrl();
  const nextSteps = isTrader
    ? `
      <ul style="padding-left: 18px; margin: 12px 0 18px 0; color: #cbd5e1;">
        <li style="margin-bottom: 6px;">Connect your live MT5 account using your read-only investor password.</li>
        <li style="margin-bottom: 6px;">Complete the quick MT5 ownership check to begin automated live tracking.</li>
        <li>Set your monthly subscription fee and start earning from verified copiers.</li>
      </ul>
    `
    : `
      <ul style="padding-left: 18px; margin: 12px 0 18px 0; color: #cbd5e1;">
        <li style="margin-bottom: 6px;">Connect your MT5 account to prepare automated execution.</li>
        <li style="margin-bottom: 6px;">Browse verified traders and pick a strategy backed by the 30-Day Win-Guarantee.</li>
        <li>Configure your lot multiplier, max open trades, and equity stop floor.</li>
      </ul>
    `;

  const html = wrapEmailLayout({
    eyebrow: isTrader ? 'Welcome Real Trader' : 'Welcome Copy Trader',
    heading: `Welcome to AlphaSync, ${params.name}!`,
    bodyHtml: `
      <p style="margin: 0 0 12px 0;">
        Your email has been verified and your <strong>${isTrader ? 'Real Trader' : 'Copy Trader'}</strong> account is ready.
      </p>
      <p style="margin: 0 0 6px 0; color: #f8fafc; font-weight: 600;">What to do next:</p>
      ${nextSteps}
      <a href="${escapeHtml(`${baseUrl}/dashboard`)}" style="display: inline-block; background: #00f576; color: #0b0f17; font-weight: 700; font-size: 13px; padding: 11px 20px; border-radius: 10px; text-decoration: none;">
        Open Your Dashboard
      </a>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `[AlphaSync] Welcome aboard, ${params.name}!`,
    html,
  });
}

export async function sendMt5ConnectedEmail(params: {
  to: string;
  name: string;
  role: 'COPIER' | 'TRADER';
  server: string;
  login: string;
  balance?: number;
  strategyTitle?: string;
}): Promise<SendEmailResult> {
  const isTrader = params.role === 'TRADER';
  const balText =
    typeof params.balance === 'number' && Number.isFinite(params.balance)
      ? `$${params.balance.toFixed(2)} USD`
      : 'Synced';

  const html = wrapEmailLayout({
    eyebrow: 'MT5 Account Connected',
    heading: isTrader
      ? 'Your Master MT5 account is linked'
      : 'Your Copier MT5 account is connected',
    bodyHtml: `
      <p style="margin: 0 0 14px 0;">Hi ${escapeHtml(params.name)},</p>
      <p style="margin: 0 0 16px 0;">
        ${
          isTrader
            ? `Your MT5 account has been verified and linked to your strategy${params.strategyTitle ? ` <strong>"${escapeHtml(params.strategyTitle)}"</strong>` : ''}. Complete the quick MT5 ownership check in your dashboard to start live verification.`
            : 'Your MT5 copier account is authenticated and ready to receive sub-second mirrored trades with your custom risk controls.'
        }
      </p>
      <div style="background: #111827; border: 1px solid #1e293b; border-radius: 12px; padding: 14px 16px; font-size: 13px;">
        <div style="margin-bottom: 6px;"><span style="color: #94a3b8;">Broker Server:</span> <strong>${escapeHtml(params.server)}</strong></div>
        <div style="margin-bottom: 6px;"><span style="color: #94a3b8;">MT5 Login:</span> <strong>#${escapeHtml(params.login)}</strong></div>
        <div><span style="color: #94a3b8;">Verified Balance:</span> <strong>${escapeHtml(balText)}</strong></div>
      </div>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `[AlphaSync] MT5 Account #${params.login} Connected`,
    html,
  });
}

export async function sendStrategyDecisionEmail(params: {
  to: string;
  name: string;
  strategyTitle: string;
  approved: boolean;
  rejectionReason?: string;
}): Promise<SendEmailResult> {
  const baseUrl = getAppBaseUrl();
  const approved = params.approved;

  const html = wrapEmailLayout({
    eyebrow: approved ? 'Strategy Approved' : 'Strategy Review Update',
    heading: approved
      ? `"${params.strategyTitle}" is live on AlphaSync!`
      : `"${params.strategyTitle}" was not approved`,
    accentColor: approved ? '#00f576' : '#ef4444',
    bodyHtml: approved
      ? `
        <p style="margin: 0 0 14px 0;">Hi ${escapeHtml(params.name)},</p>
        <p style="margin: 0 0 16px 0;">
          Congratulations! Your live MT5 strategy <strong>"${escapeHtml(params.strategyTitle)}"</strong> has passed verification and is now published on the AlphaSync Marketplace accepting copy traders.
        </p>
        <a href="${escapeHtml(`${baseUrl}/my-strategy`)}" style="display: inline-block; background: #00f576; color: #0b0f17; font-weight: 700; font-size: 13px; padding: 11px 20px; border-radius: 10px; text-decoration: none;">
          Manage Your Strategy
        </a>
      `
      : `
        <p style="margin: 0 0 14px 0;">Hi ${escapeHtml(params.name)},</p>
        <p style="margin: 0 0 14px 0;">
          Unfortunately, your strategy <strong>"${escapeHtml(params.strategyTitle)}"</strong> was declined during verification review and remains unlisted.
        </p>
        ${
          params.rejectionReason
            ? `<div style="background: #1f1215; border: 1px solid #7f1d1d; border-radius: 10px; padding: 12px 14px; color: #fecaca; margin-bottom: 16px;"><strong>Reason:</strong> ${escapeHtml(params.rejectionReason)}</div>`
            : ''
        }
        <p style="margin: 0; font-size: 13px; color: #94a3b8;">
          You can submit an updated MT5 strategy anytime from your Trader dashboard.
        </p>
      `,
  });

  return sendEmail({
    to: params.to,
    subject: approved
      ? `[AlphaSync] Strategy Approved & Published: ${params.strategyTitle}`
      : `[AlphaSync] Strategy Verification Declined: ${params.strategyTitle}`,
    html,
  });
}

export function buildNotificationEmailHtml(params: {
  title: string;
  message: string;
}): string {
  return wrapEmailLayout({
    eyebrow: 'AlphaSync Alert',
    heading: params.title,
    bodyHtml: `<p style="margin: 0;">${escapeHtml(params.message)}</p>`,
  });
}
