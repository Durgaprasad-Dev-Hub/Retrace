import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';
import Match from '../models/Match.js';
import Recovery from '../models/Recovery.js';
import { asyncHandler } from '../utils/errors.js';
import { aiEnabled } from '../services/gemini.js';
import { config } from '../config.js';

const r = Router();
r.get('/health', (_req, res) => res.json({
  status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  ai: { enabled: aiEnabled(), mode: aiEnabled() ? 'gemini' : 'demo-fallback' }, storage: config.cloudinary.enabled ? 'cloudinary' : 'demo-database-fallback',
}));
r.get('/stats', asyncHandler(async (_req, res) => {
  const [lost, found, recovered, matches] = await Promise.all([
    Item.countDocuments({ type: 'lost' }), Item.countDocuments({ type: 'found' }),
    Recovery.countDocuments({ status: 'completed' }), Match.countDocuments({ status: { $ne: 'dismissed' } }),
  ]);
  const done = await Recovery.find({ status: 'completed' }).select('createdAt completedAt').limit(200);
  const hours = done.length ? done.reduce((s, d) => s + (d.completedAt - d.createdAt) / 36e5, 0) / done.length : null;
  res.json({ lost, found, recovered, matches, avgRecoveryHours: hours === null ? null : Math.round(hours * 10) / 10 });
}));
export default r;
