import crypto from 'crypto';
import { Resend } from 'resend';
import { UserRole } from '@/types';

const DEFAULT_RESEND_FROM = 'Phollo <onboarding@resend.dev>';

const FONT_STACK =
  "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const DISPLAY_FONT_STACK =
  "'Bricolage Grotesque', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO_FONT_STACK =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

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

type EmailTone = 'brand' | 'warning' | 'danger';

function renderPrimaryButton(label: string, href: string, tone: EmailTone = 'brand'): string {
  const bg =
    tone === 'danger' ? '#C93B2B' : tone === 'warning' ? '#F7C948' : '#0B5B37';
  const color = tone === 'warning' ? '#111614' : '#FFFFFF';
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 22px 0 6px 0;">
      <tr>
        <td align="center" bgcolor="${bg}" style="border-radius: 999px;">
          <a
            href="${escapeHtml(href)}"
            target="_blank"
            style="display: inline-block; padding: 13px 26px; font-family: ${FONT_STACK}; font-size: 14px; font-weight: 800; color: ${color}; text-decoration: none; border-radius: 999px; letter-spacing: -0.01em;"
          >
            ${escapeHtml(label)}
          </a>
        </td>
      </tr>
    </table>
  `;
}

function wrapEmailLayout(params: {
  eyebrow: string;
  heading: string;
  subtitle?: string;
  preheader?: string;
  bodyHtml: string;
  tone?: EmailTone;
}): string {
  const baseUrl = getAppBaseUrl();
  const tone: EmailTone = params.tone || 'brand';

  const headerBg = tone === 'danger' ? '#7F1D1D' : '#0B5B37';
  const pillBg =
    tone === 'danger'
      ? '#FEE2E2'
      : tone === 'warning'
        ? '#F7C948'
        : '#F7C948';
  const pillColor = tone === 'danger' ? '#991B1B' : '#111614';
  const preheaderText = params.preheader || params.subtitle || params.heading;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escapeHtml(params.heading)}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #FAF7F0; color: #111614; font-family: ${FONT_STACK}; -webkit-font-smoothing: antialiased;">
    <!-- Hidden Inbox Preheader -->
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px; color: #FAF7F0;">
      ${escapeHtml(preheaderText)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAF7F0; width: 100%; padding: 28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 580px; width: 100%; background-color: #FFFFFF; border: 1px solid #E7E1D3; border-radius: 26px; overflow: hidden; box-shadow: 0 10px 30px rgba(17, 22, 20, 0.06);">
            <!-- Hero Header -->
            <tr>
              <td style="background-color: ${headerBg}; padding: 28px 32px 26px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="left" valign="middle">
                      <a href="${escapeHtml(baseUrl)}" target="_blank" style="text-decoration: none; font-family: ${DISPLAY_FONT_STACK}; font-size: 24px; font-weight: 800; letter-spacing: -0.03em; color: #FFFFFF;">
                        Phollo<span style="color: #F5B700;">.</span>
                      </a>
                    </td>
                    <td align="right" valign="middle">
                      <span style="display: inline-block; background-color: ${pillBg}; color: ${pillColor}; font-family: ${FONT_STACK}; font-size: 11px; font-weight: 800; letter-spacing: 0.02em; padding: 5px 12px; border-radius: 999px;">
                        ${escapeHtml(params.eyebrow)}
                      </span>
                    </td>
                  </tr>
                </table>

                <h1 style="margin: 22px 0 0 0; font-family: ${DISPLAY_FONT_STACK}; font-size: 24px; font-weight: 800; line-height: 1.24; letter-spacing: -0.02em; color: #FFFFFF;">
                  ${escapeHtml(params.heading)}
                </h1>
                ${params.subtitle
      ? `<p style="margin: 8px 0 0 0; font-family: ${FONT_STACK}; font-size: 13.5px; line-height: 1.55; color: rgba(255, 255, 255, 0.82);">${escapeHtml(params.subtitle)}</p>`
      : ''
    }
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding: 30px 32px 28px 32px; font-family: ${FONT_STACK}; font-size: 14.5px; line-height: 1.65; color: #36403B;">
                ${params.bodyHtml}
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color: #F4EFE4; border-top: 1px solid #E7E1D3; padding: 20px 32px 22px 32px;">
                <p style="margin: 0 0 8px 0; font-family: ${FONT_STACK}; font-size: 12px; font-weight: 700; color: #111614;">
                  Phollo &mdash; Follow verified traders automatically.
                </p>
                <p style="margin: 0 0 12px 0; font-family: ${FONT_STACK}; font-size: 11.5px; line-height: 1.55; color: #6B726D;">
                  Your trading money always stays with your broker. Trading forex involves risk and you can lose some or all of your money.
                </p>
                <p style="margin: 0; font-family: ${FONT_STACK}; font-size: 11.5px; color: #6B726D;">
                  <a href="${escapeHtml(`${baseUrl}/dashboard`)}" style="color: #0B5B37; font-weight: 700; text-decoration: none;">Dashboard</a>
                  &nbsp;&bull;&nbsp;
                  <a href="${escapeHtml(`${baseUrl}/terms`)}" style="color: #6B726D; text-decoration: none;">Terms</a>
                  &nbsp;&bull;&nbsp;
                  <a href="${escapeHtml(`${baseUrl}/privacy`)}" style="color: #6B726D; text-decoration: none;">Privacy</a>
                  &nbsp;&bull;&nbsp;
                  <a href="${escapeHtml(`${baseUrl}/risk-warning`)}" style="color: #6B726D; text-decoration: none;">Risk Warning</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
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
    console.warn('[Phollo Resend] RESEND_API_KEY is not configured; email skipped.');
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

    console.error('[Phollo Resend Error]:', fallbackAttempt.error);
    return {
      delivered: false,
      via: 'resend',
      error: fallbackAttempt.error.message,
    };
  }

  console.error('[Phollo Resend Error]:', attempt.error);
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
  const roleLabel = params.role === 'TRADER' ? 'Leader' : 'Copy Trader';
  const html = wrapEmailLayout({
    eyebrow: 'Email Verification',
    heading: 'Verify your Phollo account',
    subtitle: `Enter the 6-digit code below to activate your ${roleLabel} account.`,
    preheader: `Your Phollo verification code is ${params.otp}. Expires in 15 minutes.`,
    bodyHtml: `
      <p style="margin: 0 0 14px 0; color: #111614; font-weight: 700;">
        Hi ${escapeHtml(params.name)},
      </p>
      <p style="margin: 0 0 20px 0;">
        Welcome to Phollo! Use the one-time verification code below to confirm your email address and activate your <strong style="color: #111614;">${escapeHtml(roleLabel)}</strong> account.
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0;">
        <tr>
          <td align="center" style="background-color: #FAF7F0; border: 1.5px solid #E7E1D3; border-radius: 18px; padding: 22px 16px;">
            <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #6B726D; margin-bottom: 10px;">
              Verification code
            </div>
            <div style="font-family: ${MONO_FONT_STACK}; font-size: 34px; font-weight: 800; letter-spacing: 0.28em; color: #0B5B37; line-height: 1.1; padding-left: 0.28em;">
              ${escapeHtml(params.otp)}
            </div>
            <div style="font-size: 11.5px; color: #6B726D; margin-top: 10px;">
              Valid for 15 minutes
            </div>
          </td>
        </tr>
      </table>

      <p style="margin: 18px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #6B726D;">
        If you did not create a Phollo account, you can safely ignore this email. Never share this code with anyone.
      </p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `Your ${roleLabel} Verification Code: ${params.otp}`,
    html,
    text: `Hi ${params.name},\n\nYour Phollo ${roleLabel} verification code is: ${params.otp}\n\nThis code expires in 15 minutes. If you did not create a Phollo account, you can safely ignore this email.`,
  });
}

export async function sendPasswordResetOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
}): Promise<SendEmailResult> {
  const html = wrapEmailLayout({
    eyebrow: 'Password Reset',
    heading: 'Reset your Phollo password',
    subtitle: 'Use this 6-digit security code to set a new password.',
    preheader: `Your Phollo password reset code is ${params.otp}. Expires in 15 minutes.`,
    tone: 'warning',
    bodyHtml: `
      <p style="margin: 0 0 14px 0; color: #111614; font-weight: 700;">
        Hi ${escapeHtml(params.name)},
      </p>
      <p style="margin: 0 0 20px 0;">
        We received a request to reset the password on your Phollo account. Enter the 6-digit security code below on the reset screen to choose a new password.
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0;">
        <tr>
          <td align="center" style="background-color: #FEF9E7; border: 1.5px solid #F3D56A; border-radius: 18px; padding: 22px 16px;">
            <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #92610B; margin-bottom: 10px;">
              Password reset code
            </div>
            <div style="font-family: ${MONO_FONT_STACK}; font-size: 34px; font-weight: 800; letter-spacing: 0.28em; color: #111614; line-height: 1.1; padding-left: 0.28em;">
              ${escapeHtml(params.otp)}
            </div>
            <div style="font-size: 11.5px; color: #7A5610; margin-top: 10px;">
              Valid for 15 minutes
            </div>
          </td>
        </tr>
      </table>

      <div style="background-color: #FAF7F0; border: 1px solid #E7E1D3; border-radius: 14px; padding: 13px 16px; font-size: 12.5px; line-height: 1.55; color: #525B56;">
        <strong style="color: #111614;">Didn&rsquo;t request this?</strong> You can safely ignore this email &mdash; your password won&rsquo;t change unless someone enters this code.
      </div>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `  Password Reset Code: ${params.otp}`,
    html,
    text: `Hi ${params.name},\n\nYour Phollo password reset code is: ${params.otp}\n\nThis code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.`,
  });
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
  role: UserRole;
}): Promise<SendEmailResult> {
  const isTrader = params.role === 'TRADER';
  const baseUrl = getAppBaseUrl();
  const roleLabel = isTrader ? 'Leader' : 'Copy Trader';

  const steps = isTrader
    ? [
      {
        title: 'Connect your live MT5 account',
        desc: 'Link your broker account with a read-only investor password — we can view trades and never place or close any.',
      },
      {
        title: 'Complete verification',
        desc: 'Confirm account ownership and trade normally so Phollo can verify your live results automatically.',
      },
      {
        title: 'Publish & earn monthly',
        desc: 'Set your monthly price and earn 90% from every active Copier following your strategy.',
      },
    ]
    : [
      {
        title: 'Get a Sync Agent & connect MT5',
        desc: 'Link your broker account so your 24/7 cloud agent is ready to copy trades even when your phone is off.',
      },
      {
        title: 'Browse verified Leaders',
        desc: 'Compare live 30-day returns, drawdown, win rate, and trade history before picking a Leader.',
      },
      {
        title: 'Set your own risk limits',
        desc: 'Control your lot sizing, max open trades, and equity stop floor — and pause anytime.',
      },
    ];

  const stepsHtml = steps
    .map(
      (step, index) => `
      <tr>
        <td style="padding: ${index === 0 ? '0' : '12px'} 0 0 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAF7F0; border: 1px solid #E7E1D3; border-radius: 16px;">
            <tr>
              <td width="46" valign="top" style="padding: 14px 0 14px 14px;">
                <div style="width: 26px; height: 26px; line-height: 26px; text-align: center; border-radius: 999px; background-color: #0B5B37; color: #FFFFFF; font-size: 12px; font-weight: 800;">
                  ${index + 1}
                </div>
              </td>
              <td valign="top" style="padding: 14px 16px 14px 4px;">
                <div style="font-size: 13.5px; font-weight: 800; color: #111614; margin-bottom: 3px;">
                  ${escapeHtml(step.title)}
                </div>
                <div style="font-size: 12.5px; line-height: 1.55; color: #5F6862;">
                  ${escapeHtml(step.desc)}
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `
    )
    .join('');

  const html = wrapEmailLayout({
    eyebrow: isTrader ? 'Welcome Leader' : 'Welcome Copier',
    heading: `Welcome to Phollo, ${params.name}!`,
    subtitle: `Your ${roleLabel} account is verified and ready to go.`,
    preheader: `Your Phollo ${roleLabel} account is active. Open your dashboard to get started.`,
    bodyHtml: `
      <p style="margin: 0 0 16px 0;">
        Your email has been verified and your <strong style="color: #111614;">${escapeHtml(roleLabel)}</strong> account is live. Here&rsquo;s how to get started in 3 quick steps:
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 16px 0 6px 0;">
        ${stepsHtml}
      </table>

      ${renderPrimaryButton(
      isTrader ? 'Open Leader Dashboard →' : 'Open Copy Dashboard →',
      `${baseUrl}/dashboard`
    )}
    `,
  });

  const plainSteps = steps
    .map((s, i) => `${i + 1}. ${s.title} — ${s.desc}`)
    .join('\n');

  return sendEmail({
    to: params.to,
    subject: `  Welcome aboard, ${params.name}!`,
    html,
    text: `Welcome to Phollo, ${params.name}!\n\nYour ${roleLabel} account is verified and ready.\n\nWhat to do next:\n${plainSteps}\n\nOpen your dashboard: ${baseUrl}/dashboard`,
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
  const baseUrl = getAppBaseUrl();
  const balText =
    typeof params.balance === 'number' && Number.isFinite(params.balance)
      ? `$${params.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
      : 'Synced';

  const html = wrapEmailLayout({
    eyebrow: 'MT5 Connected',
    heading: isTrader
      ? 'Your Leader MT5 account is linked'
      : 'Your MT5 account is connected',
    subtitle: `Login #${params.login} on ${params.server} has been verified.`,
    preheader: `MT5 account #${params.login} (${params.server}) is now connected to Phollo.`,
    bodyHtml: `
      <p style="margin: 0 0 14px 0; color: #111614; font-weight: 700;">
        Hi ${escapeHtml(params.name)},
      </p>
      <p style="margin: 0 0 18px 0;">
        ${isTrader
        ? `Your MT5 account has been verified and linked to your strategy${params.strategyTitle ? ` <strong style="color: #111614;">&ldquo;${escapeHtml(params.strategyTitle)}&rdquo;</strong>` : ''}. Complete your ownership check in <strong style="color: #111614;">My Strategy</strong> to begin live tracking.`
        : 'Your MT5 account is verified and encrypted with AES-256-GCM. You can now copy any verified Leader with your own lot sizing and equity stop floor.'
      }
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAF7F0; border: 1px solid #E7E1D3; border-radius: 18px; margin: 18px 0;">
        <tr>
          <td style="padding: 16px 20px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px;">
              <tr>
                <td style="padding: 6px 0; color: #6B726D;">Broker server</td>
                <td align="right" style="padding: 6px 0; font-weight: 800; color: #111614;">${escapeHtml(params.server)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; border-top: 1px solid #EAE4D7; color: #6B726D;">MT5 login</td>
                <td align="right" style="padding: 6px 0; border-top: 1px solid #EAE4D7; font-family: ${MONO_FONT_STACK}; font-weight: 800; color: #111614;">#${escapeHtml(params.login)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; border-top: 1px solid #EAE4D7; color: #6B726D;">Verified balance</td>
                <td align="right" style="padding: 6px 0; border-top: 1px solid #EAE4D7; font-family: ${MONO_FONT_STACK}; font-weight: 800; color: #0B5B37;">${escapeHtml(balText)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; border-top: 1px solid #EAE4D7; color: #6B726D;">Access mode</td>
                <td align="right" style="padding: 6px 0; border-top: 1px solid #EAE4D7; font-weight: 700; color: #111614;">${isTrader ? 'View-only investor' : 'Encrypted trade copy'}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      ${renderPrimaryButton(
        isTrader ? 'Open My Strategy →' : 'Open My Agents →',
        `${baseUrl}${isTrader ? '/my-strategy' : '/my-mt5-accounts'}`
      )}
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `  MT5 Account #${params.login} Connected`,
    html,
    text: `Hi ${params.name},\n\nYour MT5 account #${params.login} on ${params.server} is now connected to Phollo.\nVerified balance: ${balText}\n\nManage it here: ${baseUrl}${isTrader ? '/my-strategy' : '/my-mt5-accounts'}`,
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
    eyebrow: approved ? 'Strategy Approved' : 'Verification Update',
    heading: approved
      ? `"${params.strategyTitle}" is now live!`
      : `"${params.strategyTitle}" was not approved`,
    subtitle: approved
      ? 'Your strategy passed verification and is now published on the Phollo Marketplace.'
      : 'Your strategy could not be listed after verification review.',
    preheader: approved
      ? `Congratulations! "${params.strategyTitle}" is now live on the Phollo Marketplace.`
      : `Update on your strategy "${params.strategyTitle}" verification review.`,
    tone: approved ? 'brand' : 'danger',
    bodyHtml: approved
      ? `
        <p style="margin: 0 0 14px 0; color: #111614; font-weight: 700;">
          Hi ${escapeHtml(params.name)},
        </p>
        <p style="margin: 0 0 16px 0;">
          Congratulations! Your live MT5 strategy <strong style="color: #111614;">&ldquo;${escapeHtml(params.strategyTitle)}&rdquo;</strong> has passed verification and is now live on the Phollo Marketplace.
        </p>

        <div style="background-color: #E8F4ED; border: 1px solid #C6E3D2; border-radius: 16px; padding: 14px 18px; margin: 16px 0; font-size: 13px; line-height: 1.6; color: #0B5B37;">
          <strong>You&rsquo;re ready to accept Copiers:</strong> Keep trading your MT5 account as normal. Copiers can now view your verified metrics and follow your trades automatically.
        </div>

        ${renderPrimaryButton('Manage Your Strategy →', `${baseUrl}/my-strategy`)}
      `
      : `
        <p style="margin: 0 0 14px 0; color: #111614; font-weight: 700;">
          Hi ${escapeHtml(params.name)},
        </p>
        <p style="margin: 0 0 16px 0;">
          Your strategy <strong style="color: #111614;">&ldquo;${escapeHtml(params.strategyTitle)}&rdquo;</strong> was declined during verification review and remains unlisted on the Marketplace.
        </p>
        ${params.rejectionReason
        ? `
              <div style="background-color: #FDF1F1; border: 1px solid #F5C6C2; border-radius: 16px; padding: 14px 18px; color: #991B1B; margin: 16px 0; font-size: 13px; line-height: 1.6;">
                <strong style="display: block; margin-bottom: 4px;">Review note:</strong>
                ${escapeHtml(params.rejectionReason)}
              </div>
            `
        : ''
      }
        <p style="margin: 0 0 8px 0; font-size: 13.5px; color: #5F6862;">
          You can review your account settings and submit an updated MT5 strategy anytime from your Leader dashboard.
        </p>

        ${renderPrimaryButton('Open My Strategy →', `${baseUrl}/my-strategy`, 'danger')}
      `,
  });

  return sendEmail({
    to: params.to,
    subject: approved
      ? `  Strategy Approved & Published: ${params.strategyTitle}`
      : `  Strategy Verification Update: ${params.strategyTitle}`,
    html,
    text: approved
      ? `Hi ${params.name},\n\nCongratulations! Your strategy "${params.strategyTitle}" has been approved and is now live on the Phollo Marketplace.\n\nManage your strategy: ${baseUrl}/my-strategy`
      : `Hi ${params.name},\n\nYour strategy "${params.strategyTitle}" was not approved during verification review.${params.rejectionReason ? `\n\nReason: ${params.rejectionReason}` : ''}\n\nManage your strategy: ${baseUrl}/my-strategy`,
  });
}

export function buildNotificationEmailHtml(params: {
  title: string;
  message: string;
  eyebrow?: string;
  actionLabel?: string;
  actionUrl?: string;
  tone?: EmailTone;
}): string {
  const baseUrl = getAppBaseUrl();
  const actionUrl = params.actionUrl || `${baseUrl}/dashboard`;
  const actionLabel = params.actionLabel || 'Open Phollo →';

  return wrapEmailLayout({
    eyebrow: params.eyebrow || 'Phollo Alert',
    heading: params.title,
    preheader: params.message,
    tone: params.tone || 'brand',
    bodyHtml: `
      <div style="background-color: #FAF7F0; border: 1px solid #E7E1D3; border-radius: 16px; padding: 18px 20px; color: #1F2723; font-size: 14.5px; line-height: 1.65;">
        ${escapeHtml(params.message)}
      </div>
      ${renderPrimaryButton(actionLabel, actionUrl, params.tone || 'brand')}
    `,
  });
}

export type PlatformUpdateEmailMode = 'MAINTENANCE' | 'UPDATE_COMPLETE' | 'NOTICE';

export interface PlatformUpdateRecipient {
  email: string;
  name: string;
  role: UserRole;
}

export function buildPlatformUpdateEmail(params: {
  name: string;
  role: UserRole;
  title: string;
  message: string;
  mode: PlatformUpdateEmailMode;
}): { subject: string; html: string; text: string } {
  const baseUrl = getAppBaseUrl();
  const isTrader = params.role === 'TRADER';
  const targetPath = isTrader ? '/my-strategy' : '/my-mt5-accounts';
  const targetLabel = isTrader ? 'Open My Strategy →' : 'Open My Agents →';
  const cleanTitle =
    params.title.trim() ||
    (params.mode === 'MAINTENANCE'
      ? 'Scheduled Maintenance Underway'
      : params.mode === 'UPDATE_COMPLETE'
        ? 'Phollo is Back Online'
        : 'Platform Update from Phollo');
  const cleanMessage =
    params.message.trim() ||
    (params.mode === 'MAINTENANCE'
      ? 'We are performing scheduled maintenance on Phollo. The platform is temporarily paused and will be back shortly.'
      : params.mode === 'UPDATE_COMPLETE'
        ? 'Maintenance is complete and Phollo is back online. Please check your MT5 connection and tap Start Agent if your agent shows offline.'
        : 'We have an important update regarding your Phollo account.');

  const eyebrow =
    params.mode === 'MAINTENANCE'
      ? 'Maintenance Notice'
      : params.mode === 'UPDATE_COMPLETE'
        ? 'Update Complete'
        : 'Platform Update';

  const subtitle =
    params.mode === 'MAINTENANCE'
      ? 'Phollo is temporarily paused while we deploy updates and improvements.'
      : params.mode === 'UPDATE_COMPLETE'
        ? 'Phollo is back online — your dashboard is ready to use.'
        : 'Here is the latest update from the Phollo team.';

  const emailTone: EmailTone =
    params.mode === 'MAINTENANCE' ? 'warning' : 'brand';

  const formattedMessageHtml = escapeHtml(cleanMessage).replace(/\r?\n/g, '<br />');

  const extraCalloutHtml =
    params.mode === 'MAINTENANCE'
      ? `
        <div style="background-color: #FEF9E7; border: 1px solid #F3D56A; border-radius: 16px; padding: 14px 18px; margin: 18px 0 0 0; font-size: 13px; line-height: 1.6; color: #7A5610;">
          <strong style="display: block; color: #111614; margin-bottom: 4px;">Your funds &amp; open trades remain safe</strong>
          Your trading funds always stay with your own broker and any already-open positions stay on your MT5 account. Once maintenance finishes, open <strong>${isTrader ? 'My Strategy' : 'My Agents'}</strong> and tap <strong>${isTrader ? 'Start / Refresh MT5' : 'Start Agent'}</strong> if your MT5 shows offline.
        </div>
      `
      : params.mode === 'UPDATE_COMPLETE'
        ? `
          <div style="background-color: #E8F4ED; border: 1px solid #C6E3D2; border-radius: 16px; padding: 14px 18px; margin: 18px 0 4px 0; font-size: 13px; line-height: 1.6; color: #0B5B37;">
            <strong style="display: block; margin-bottom: 4px;">Quick check after restart</strong>
            Because MT5 terminals restart during platform updates, please open <strong>${isTrader ? 'My Strategy' : 'My Agents'}</strong> and tap <strong>${isTrader ? 'Start / Refresh MT5' : 'Start Agent'}</strong> if your connection shows offline.
          </div>
          ${renderPrimaryButton(targetLabel, `${baseUrl}${targetPath}`)}
        `
        : renderPrimaryButton('Open Phollo Dashboard →', `${baseUrl}/dashboard`);

  const html = wrapEmailLayout({
    eyebrow,
    heading: cleanTitle,
    subtitle,
    preheader: cleanMessage.slice(0, 140),
    tone: emailTone,
    bodyHtml: `
      <p style="margin: 0 0 14px 0; color: #111614; font-weight: 700;">
        Hi ${escapeHtml(params.name || 'Trader')},
      </p>
      <div style="background-color: #FAF7F0; border: 1px solid #E7E1D3; border-radius: 16px; padding: 18px 20px; color: #1F2723; font-size: 14.5px; line-height: 1.65;">
        ${formattedMessageHtml}
      </div>
      ${extraCalloutHtml}
    `,
  });

  const subjectPrefix =
    params.mode === 'MAINTENANCE'
      ? ''
      : params.mode === 'UPDATE_COMPLETE'
        ? ''
        : '';

  const textLines = [
    `Hi ${params.name || 'Trader'},`,
    '',
    cleanTitle,
    cleanMessage,
    '',
    params.mode === 'MAINTENANCE'
      ? `Your trading funds remain safe with your broker. Once maintenance finishes, open ${baseUrl}${targetPath} to check or restart your MT5 connection.`
      : `Open Phollo: ${baseUrl}${params.mode === 'UPDATE_COMPLETE' ? targetPath : '/dashboard'}`,
  ];

  return {
    subject: `${subjectPrefix} ${cleanTitle}`,
    html,
    text: textLines.join('\n'),
  };
}

export async function sendPlatformUpdateEmail(params: {
  to: string;
  name: string;
  role: UserRole;
  title: string;
  message: string;
  mode: PlatformUpdateEmailMode;
}): Promise<SendEmailResult> {
  const built = buildPlatformUpdateEmail(params);
  return sendEmail({
    to: params.to,
    subject: built.subject,
    html: built.html,
    text: built.text,
  });
}

export interface BroadcastEmailResult {
  totalRecipients: number;
  deliveredCount: number;
  failedCount: number;
  error?: string;
}

export async function sendPlatformUpdateBroadcast(params: {
  recipients: PlatformUpdateRecipient[];
  title: string;
  message: string;
  mode: PlatformUpdateEmailMode;
}): Promise<BroadcastEmailResult> {
  // Deduplicate by lowercase email
  const seen = new Set<string>();
  const uniqueRecipients: PlatformUpdateRecipient[] = [];
  for (const r of params.recipients) {
    const cleanEmail = String(r.email || '').toLowerCase().trim();
    if (!cleanEmail || seen.has(cleanEmail)) continue;
    seen.add(cleanEmail);
    uniqueRecipients.push({
      email: cleanEmail,
      name: String(r.name || 'Trader').trim(),
      role: r.role,
    });
  }

  if (uniqueRecipients.length === 0) {
    return { totalRecipients: 0, deliveredCount: 0, failedCount: 0 };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) {
    console.warn('[Phollo Resend] RESEND_API_KEY is not configured; broadcast skipped.');
    return {
      totalRecipients: uniqueRecipients.length,
      deliveredCount: 0,
      failedCount: uniqueRecipients.length,
      error: 'RESEND_API_KEY is not configured.',
    };
  }

  const resend = new Resend(resendKey);
  const configuredFrom = process.env.EMAIL_FROM?.trim() || DEFAULT_RESEND_FROM;
  const CHUNK_SIZE = 50;

  let deliveredCount = 0;
  let failedCount = 0;
  let lastError: string | undefined;

  for (let i = 0; i < uniqueRecipients.length; i += CHUNK_SIZE) {
    const chunk = uniqueRecipients.slice(i, i + CHUNK_SIZE);
    const buildPayloads = (fromAddress: string) =>
      chunk.map((recipient) => {
        const built = buildPlatformUpdateEmail({
          name: recipient.name,
          role: recipient.role,
          title: params.title,
          message: params.message,
          mode: params.mode,
        });
        return {
          from: fromAddress,
          to: [recipient.email],
          subject: built.subject,
          html: built.html,
          text: built.text,
        };
      });

    try {
      const attempt = await resend.batch.send(buildPayloads(configuredFrom));
      if (!attempt.error) {
        deliveredCount += chunk.length;
        continue;
      }

      if (configuredFrom !== DEFAULT_RESEND_FROM) {
        const fallbackAttempt = await resend.batch.send(
          buildPayloads(DEFAULT_RESEND_FROM)
        );
        if (!fallbackAttempt.error) {
          deliveredCount += chunk.length;
          continue;
        }
        lastError = fallbackAttempt.error.message;
      } else {
        lastError = attempt.error.message;
      }

      failedCount += chunk.length;
      console.error('[Phollo Resend Broadcast Error]:', lastError);
    } catch (err: unknown) {
      failedCount += chunk.length;
      lastError = err instanceof Error ? err.message : 'Broadcast batch failed.';
      console.error('[Phollo Resend Broadcast Exception]:', err);
    }
  }

  return {
    totalRecipients: uniqueRecipients.length,
    deliveredCount,
    failedCount,
    ...(lastError ? { error: lastError } : {}),
  };
}
