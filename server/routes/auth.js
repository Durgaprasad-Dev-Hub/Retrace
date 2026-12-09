import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { validate } from '../middleware/security.js';
import { requireAuth, setSession, clearSession } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, skip: () => process.env.NODE_ENV === 'test' });
const email = z.string().trim().toLowerCase().email().max(120);
const reg = z.object({ name: z.string().trim().min(2).max(80), email, password: z.string().min(8).max(100) }).strict();
const login = z.object({ email, password: z.string().min(1).max(100) }).strict();
const profile = z.object({ name: z.string().trim().min(2).max(80).optional(), phone: z.string().trim().max(20).optional(), emailAlerts: z.boolean().optional() }).strict();

r.get('/csrf', (_req, res) => res.json({ ok: true }));

r.post('/register', limiter, validate(reg), asyncHandler(async (req, res) => {
  if (await User.exists({ email: req.body.email })) throw new AppError(409, 'An account with this email already exists.');
  const user = await User.create({ name: req.body.name, email: req.body.email, passwordHash: await bcrypt.hash(req.body.password, 12) });
  setSession(res, user._id);
  res.status(201).json({ user: user.toPublic() });
}));

r.post('/login', limiter, validate(login), asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(req.body.password, user.passwordHash));
  if (!ok) throw new AppError(401, 'Email or password is incorrect.');
  setSession(res, user._id);
  res.json({ user: user.toPublic() });
}));

r.post('/logout', (_req, res) => { clearSession(res); res.json({ ok: true }); });
r.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toPublic() }));
r.patch('/me', requireAuth, validate(profile), asyncHandler(async (req, res) => {
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ user: req.user.toPublic() });
}));
export default r;
