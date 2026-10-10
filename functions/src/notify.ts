/**
 * notify() — the single place every customer notification goes through.
 * 1. Sends on each channel the customer has enabled (FCM push, Twilio SMS, SendGrid email).
 * 2. Logs one document per channel in `messages` (the communications log the office sees).
 * Provider failures never throw: they are logged with status "failed" so the office can follow up.
 */
import { defineSecret, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import twilio from 'twilio';
import sgMail from '@sendgrid/mail';
import { db, messaging, nowNZ } from './admin';
import type { Channel, Customer, Message, NotifyPrefs } from './shared/types';

export const TWILIO_SID = defineSecret('TWILIO_ACCOUNT_SID');
export const TWILIO_TOKEN = defineSecret('TWILIO_AUTH_TOKEN');
export const TWILIO_FROM = defineString('TWILIO_FROM_NUMBER', { default: '+6400000000' });
export const SENDGRID_KEY = defineSecret('SENDGRID_API_KEY');
export const EMAIL_FROM = defineString('EMAIL_FROM', { default: 'help@easyappliances.co.nz' });
/** Set DRY_RUN=true in .env.local for the emulator: messages are logged but not sent. */
export const DRY_RUN = defineString('DRY_RUN', { default: 'false' });

export const NOTIFY_SECRETS = [TWILIO_SID, TWILIO_TOKEN, SENDGRID_KEY];

export interface NotifyOptions {
  template: string;
  jobNo?: string | null;
  orderNo?: string | null;
  channels?: Channel[];           // override the customer's preferences (e.g. receipts are always email)
  subject?: string;
}

/** Convert NZ local numbers (021 555 0198) to E.164 (+6421 555 0198) for Twilio. */
export function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('64')) return '+' + digits;
  if (digits.startsWith('0')) return '+64' + digits.slice(1);
  return '+' + digits;
}

export async function notify(customerId: string, text: string, opts: NotifyOptions): Promise<void> {
  const snap = await db.collection('customers').doc(customerId).get();
  if (!snap.exists) { logger.warn('notify: unknown customer', { customerId }); return; }
  const c = snap.data() as Customer;
  const prefs: NotifyPrefs = c.prefs ?? { push: false, sms: false, email: true };
  const channels = opts.channels ?? (['push', 'sms', 'email'] as Channel[]).filter(ch => prefs[ch]);
  const dry = DRY_RUN.value() === 'true';

  for (const channel of channels) {
    const log: Message = {
      at: nowNZ(), channel, customerId, recipient: c.name,
      to: channel === 'email' ? c.email : channel === 'sms' ? c.phone : `${c.fcmTokens?.length ?? 0} device(s)`,
      jobNo: opts.jobNo ?? null, orderNo: opts.orderNo ?? null,
      template: opts.template, text, status: 'sent',
    };
    try {
      if (dry) { log.status = 'delivered'; }
      else if (channel === 'push') {
        const tokens = c.fcmTokens ?? [];
        if (!tokens.length) { log.status = 'failed'; }
        else {
          const res = await messaging.sendEachForMulticast({
            tokens, notification: { title: 'Easy Appliances', body: text },
            data: { jobNo: opts.jobNo ?? '', orderNo: opts.orderNo ?? '', template: opts.template },
          });
          log.status = res.successCount > 0 ? 'delivered' : 'failed';
          // prune tokens the device has revoked
          const dead = res.responses.map((r, i) => (!r.success ? tokens[i] : null)).filter(Boolean) as string[];
          if (dead.length) await snap.ref.update({ fcmTokens: tokens.filter(t => !dead.includes(t)) });
        }
      } else if (channel === 'sms') {
        const client = twilio(TWILIO_SID.value(), TWILIO_TOKEN.value());
        const msg = await client.messages.create({ to: toE164(c.phone), from: TWILIO_FROM.value(), body: `Easy Appliances: ${text}` });
        log.providerId = msg.sid; log.status = 'sent';
      } else if (channel === 'email') {
        sgMail.setApiKey(SENDGRID_KEY.value());
        const [res] = await sgMail.send({
          to: c.email, from: { email: EMAIL_FROM.value(), name: 'Easy Appliances' },
          subject: opts.subject ?? (opts.jobNo ? `Update on job ${opts.jobNo}` : opts.orderNo ? `Your order ${opts.orderNo}` : 'Easy Appliances'),
          text, html: `<p>Kia ora ${c.name.split(' ')[0]},</p><p>${text}</p><p>— Easy Appliances · 09 555 0123</p>`,
        });
        log.providerId = String(res.headers['x-message-id'] ?? ''); log.status = 'sent';
      }
    } catch (err) {
      logger.error('notify failed', { channel, customerId, err: String(err) });
      log.status = 'failed';
    }
    await db.collection('messages').add(log);
  }
}
