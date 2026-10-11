/**
 * Spark: email via EmailJS's REST endpoint, from the app. Only the PUBLIC key is used.
 * In the EmailJS dashboard: restrict allowed origins to the app's domains, and make the template use
 * these params: {{to_email}} {{to_name}} {{subject}} {{message}} {{job_no}} {{order_no}}.
 * Like notify.ts, a provider failure never throws — it returns 'failed' so it can be logged.
 */
import { ConfigError } from '../errors';
import { getConfig } from '../runtime';
import type { EmailStatus, SendEmailInput } from '../types';

const ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';

export async function sendEmail(input: SendEmailInput): Promise<EmailStatus> {
  const { emailjs, dev } = getConfig();
  if (!emailjs.publicKey || !emailjs.serviceId || !emailjs.templateId) {
    // Email is optional: never fail a booking/assignment because EmailJS isn't set up. The in-app alert still goes.
    const missing = new ConfigError('EmailJS', ['EMAILJS_PUBLIC_KEY', 'EMAILJS_SERVICE_ID', 'EMAILJS_TEMPLATE_ID']);
    if (dev) console.info('[sendEmail · not configured]', input); else console.warn(missing.message);
    return 'skipped';
  }
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: emailjs.serviceId,
        template_id: emailjs.templateId,
        user_id: emailjs.publicKey,
        template_params: {
          to_email: input.to, to_name: input.toName, subject: input.subject, message: input.text,
          job_no: input.jobNo ?? '', order_no: input.orderNo ?? '',
        },
      }),
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
