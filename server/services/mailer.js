import { config } from '../config.js';

/** Optional email via Resend's HTTP API. Never includes private evidence. */
export async function sendEmail({ to, subject, text }) {
  if (!config.email.resendKey) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${config.email.resendKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: config.email.from, to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch { return false; }
}
