import crypto from 'node:crypto';
import { config } from '../config.js';

const hash = (recoveryId, code) =>
  crypto.createHmac('sha256', config.otpSecret).update(`${recoveryId}:${code}`).digest('hex');

/** Issue a fresh 6-digit single-use OTP. Only the HMAC is stored. */
export function issueOtp(recoveryId, now = Date.now(), ttlMs = config.limits.otpTtlMs) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  return {
    code,
    record: { hash: hash(recoveryId, code), expiresAt: new Date(now + ttlMs), attempts: 0, usedAt: null, issuedAt: new Date(now) },
  };
}

/** Pure check; the caller persists attempts/usedAt atomically. */
export function checkOtp(record, recoveryId, code, now = Date.now(), maxAttempts = config.limits.otpAttempts) {
  if (!record || !record.hash) return { ok: false, reason: 'not_issued' };
  if (record.usedAt) return { ok: false, reason: 'already_used' };
  if (new Date(record.expiresAt).getTime() <= now) return { ok: false, reason: 'expired' };
  if ((record.attempts || 0) >= maxAttempts) return { ok: false, reason: 'locked' };
  const a = Buffer.from(hash(recoveryId, String(code)));
  const b = Buffer.from(record.hash);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  return ok ? { ok: true } : { ok: false, reason: 'mismatch' };
}
