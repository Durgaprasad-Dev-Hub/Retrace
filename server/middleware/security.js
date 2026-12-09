import crypto from 'node:crypto';
import { config } from '../config.js';

/** Double-submit CSRF: cookie `csrf` must equal header `x-csrf-token` on mutating requests. */
export function csrf(req, res, next) {
  let token = req.cookies?.csrf;
  if (!token) {
    token = crypto.randomBytes(24).toString('hex');
    res.cookie('csrf', token, { httpOnly: false, sameSite: 'strict', secure: config.isProd, path: '/' });
    req.cookies = { ...(req.cookies || {}), csrf: token };
  }
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const header = req.get('x-csrf-token') || '';
  const ok = header.length === token.length && crypto.timingSafeEqual(Buffer.from(header), Buffer.from(token));
  if (!ok) return res.status(403).json({ error: 'Invalid or missing CSRF token.', code: 'csrf' });
  next();
}

function clean(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) delete obj[key];
    else clean(obj[key]);
  }
}
/** Strip Mongo operator keys ($ne, $gt, a.b) from untrusted input (NoSQL injection). */
export function sanitize(req, _res, next) {
  clean(req.body);
  clean(req.query);
  clean(req.params);
  next();
}

export const validate = (schema, where = 'body') => (req, res, next) => {
  const parsed = schema.safeParse(req[where]);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Validation failed.',
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  req[where] = parsed.data;
  next();
};

export function errorHandler(err, _req, res, _next) {
  if (err.name === 'MulterError') return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Image is larger than 5 MB.' : err.message });
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid identifier.' });
  const status = err.status || 500;
  if (status >= 500) console.error('[error]', err.message);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side.' : err.message, code: err.code });
}
