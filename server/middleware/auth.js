import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import User from '../models/User.js';

export const COOKIE = 'rt_token';

export function setSession(res, userId) {
  const token = jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: config.isProd, maxAge: 7 * 864e5, path: '/' });
}
export const clearSession = (res) => res.clearCookie(COOKIE, { path: '/' });

async function load(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  try {
    const { sub } = jwt.verify(token, config.jwtSecret);
    return await User.findById(sub);
  } catch {
    return null;
  }
}

export async function optionalAuth(req, _res, next) {
  try { req.user = await load(req); } catch { req.user = null; }
  next();
}
export async function requireAuth(req, res, next) {
  try {
    req.user = await load(req);
    if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.', code: 'unauthenticated' });
    next();
  } catch (e) { next(e); }
}
