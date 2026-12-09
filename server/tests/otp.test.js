import { describe, it, expect } from 'vitest';
import { issueOtp, checkOtp } from '../utils/otp.js';

describe('recovery OTP', () => {
  it('issues a 6-digit code and stores only a hash', () => {
    const { code, record } = issueOtp('rec1');
    expect(code).toMatch(/^\d{6}$/);
    expect(JSON.stringify(record)).not.toContain(code);
  });
  it('accepts the right code and rejects wrong code or another recovery', () => {
    const { code, record } = issueOtp('rec1');
    expect(checkOtp(record, 'rec1', code).ok).toBe(true);
    expect(checkOtp(record, 'rec1', '000000' === code ? '111111' : '000000').reason).toBe('mismatch');
    expect(checkOtp(record, 'rec2', code).ok).toBe(false);
  });
  it('expires', () => {
    const now = Date.now();
    const { code, record } = issueOtp('r', now, 1000);
    expect(checkOtp(record, 'r', code, now + 500).ok).toBe(true);
    expect(checkOtp(record, 'r', code, now + 1001).reason).toBe('expired');
  });
  it('cannot be reused once used and locks after too many attempts', () => {
    const { code, record } = issueOtp('r');
    expect(checkOtp({ ...record, usedAt: new Date() }, 'r', code).reason).toBe('already_used');
    expect(checkOtp({ ...record, attempts: 5 }, 'r', code).reason).toBe('locked');
    expect(checkOtp(undefined, 'r', code).reason).toBe('not_issued');
  });
});
