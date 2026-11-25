import User from '@/models/User';
import { buildNotificationEmailHtml, sendEmail } from '@/lib/email';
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
  /** Set true when a dedicated transactional email was already dispatched by the caller. */
  skipEmail?: boolean;
}

/**
 * Dispatches both an In-App Notification (saved to User.notifications in MongoDB)
 * and an Email Notification (via Resend API or SMTP_WEBHOOK_URL if configured).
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

  // 2. Dispatch Email Notification
  if (!payload.skipEmail) {
    try {
      let targetEmail = payload.email;
      if (!targetEmail && payload.userId) {
        const u = await User.findById(payload.userId).select('email').lean();
        if (u?.email) targetEmail = u.email;
      }

      if (targetEmail) {
        await sendEmail({
          to: targetEmail,
          subject: `[AlphaSync] ${payload.title}`,
          html: buildNotificationEmailHtml({
            title: payload.title,
            message: payload.message,
          }),
          text: payload.message,
        });
      }
    } catch {
      // Non-blocking email dispatch fallback
    }
  }

  return notif;
}
