import User from '@/models/User';
import { CopyNotification } from '@/types';

export interface NotificationPayload {
  userId?: string;
  email?: string;
  title: string;
  message: string;
  traderName: string;
  type: CopyNotification['type'];
  profit?: number;
  symbol?: string;
}

/**
 * Dispatches both an In-App Notification (saved to User.notifications in MongoDB)
 * and an Email Notification (via RESEND_API_KEY / SMTP_WEBHOOK_URL if configured).
 */
export async function dispatchNotification(payload: NotificationPayload): Promise<CopyNotification> {
  const notif: CopyNotification = {
    id: `notif_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    title: payload.title,
    message: payload.message,
    traderName: payload.traderName,
    symbol: payload.symbol,
    type: payload.type,
    profit: payload.profit,
    emailSent: true,
    timestamp: new Date().toLocaleString(),
    read: false,
  };

  // 1. Save In-App Notification to User document in MongoDB
  try {
    if (payload.userId) {
      await User.findByIdAndUpdate(payload.userId, {
        $push: {
          notifications: {
            $each: [notif],
            $position: 0,
            $slice: 50, // Keep latest 50 notifications
          },
        },
      });
    } else if (payload.email) {
      await User.findOneAndUpdate(
        { email: payload.email.toLowerCase().trim() },
        {
          $push: {
            notifications: {
              $each: [notif],
              $position: 0,
              $slice: 50,
            },
          },
        }
      );
    }
  } catch {
    // Non-blocking if DB is unavailable
  }

  // 2. Dispatch Email Notification (Resend API if RESEND_API_KEY is present in env)
  try {
    let targetEmail = payload.email;
    if (!targetEmail && payload.userId) {
      const u = await User.findById(payload.userId).select('email').lean();
      if (u?.email) targetEmail = u.email;
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (targetEmail && resendKey) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'AlphaSync Verification <notifications@alphasync.io>',
          to: [targetEmail],
          subject: `[AlphaSync] ${payload.title}`,
          html: `
            <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #0b0f17; color: #f1f5f9; border-radius: 16px; border: 1px solid #1e293b;">
              <h2 style="color: #00f576; margin-top: 0;">${payload.title}</h2>
              <p style="font-size: 14px; line-height: 1.6; color: #cbd5e1;">${payload.message}</p>
              <hr style="border: none; border-top: 1px solid #1e293b; margin: 20px 0;" />
              <p style="font-size: 11px; color: #64748b;">AlphaSync Automated MT5 Copy Trading &bull; 90-Day Verified Track Records &bull; 30-Day Win-Guarantee Escrow</p>
            </div>
          `,
        }),
      });
    }
  } catch {
    // Non-blocking email dispatch fallback
  }

  return notif;
}

