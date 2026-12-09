import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import Item, { CATEGORIES } from '../models/Item.js';
import AgentRun from '../models/AgentRun.js';
import Match from '../models/Match.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/security.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { approximate } from '../utils/geo.js';
import { publicItem } from '../utils/serialize.js';
import { processImage, storeImage } from '../services/images.js';
import { analyzeImage } from '../services/vision.js';
import { cachedVision } from '../agents/visionAgent.js';
import { runReportPipeline } from '../agents/pipeline.js';
import { aiEnabled } from '../services/gemini.js';
import { deleteReport } from '../services/deleteReport.js';
import { attachReportAssets } from '../services/reportAssets.js';

const r = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const heavy = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, skip: () => process.env.NODE_ENV === 'test' });

const safeUrl = z.string().max(900_000).refine((u) => /^data:image\/(webp|jpeg|png);base64,/.test(u) || /^https:\/\/res\.cloudinary\.com\//.test(u), 'Image must be an uploaded RETRACE image');
const createSchema = z.object({
  type: z.enum(['lost', 'found']),
  title: z.string().trim().min(3).max(120),
  category: z.enum(CATEGORIES).default('other'),
  colors: z.array(z.string().trim().max(30)).max(5).default([]),
  brand: z.string().trim().max(60).default(''),
  material: z.string().trim().max(60).default(''),
  description: z.string().trim().max(1500).default(''),
  distinguishing: z.array(z.string().trim().max(120)).max(6).default([]),
  images: z.array(z.object({ url: safeUrl, publicId: z.string().max(200).optional(), hash: z.string().regex(/^[a-f0-9]{64}$/).optional() })).max(4).default([]),
  eventAt: z.coerce.date().max(new Date(Date.now() + 864e5)),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  locationLabel: z.string().trim().max(160).default(''),
  publicLabel: z.string().trim().max(160).default(''),
  privateDetails: z.string().trim().max(1000).default(''),
  evidence: z.array(z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) })).max(5).default([]),
}).strict();

const listSchema = z.object({
  q: z.string().trim().max(80).optional(), type: z.enum(['lost', 'found']).optional(), category: z.enum(CATEGORIES).optional(),
  status: z.enum(['open', 'matched', 'verifying', 'recovering', 'recovered', 'closed']).optional(),
  from: z.coerce.date().optional(), to: z.coerce.date().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional(), radiusKm: z.coerce.number().min(1).max(500).optional(),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(12),
});

/** Upload + (cached) AI extraction for the report form. Images are re-encoded, stripped of metadata and validated by signature. */
r.post('/upload', requireAuth, heavy, upload.single('image'), asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError(400, 'Attach an image in the "image" field.');
  const processed = await processImage(req.file.buffer);
  const stored = await storeImage(processed);
  const { value } = await cachedVision(processed.hash, () =>
    analyzeImage({ image: { mime: processed.mime, base64: processed.buffer.toString('base64') }, hint: String(req.body?.hint || '').slice(0, 300) }));
  res.status(201).json({ image: { url: stored.url, publicId: stored.publicId, hash: stored.hash }, analysis: value, demoStorage: Boolean(stored.demoStorage), aiMode: aiEnabled() ? 'gemini' : 'demo-fallback' });
}));

r.get('/', optionalAuth, validate(listSchema, 'query'), asyncHandler(async (req, res) => {
  const { q, type, category, status, from, to, lat, lng, radiusKm, page, limit } = req.query;
  const f = {};
  if (type) f.type = type;
  if (category) f.category = category;
  f.status = status || { $in: ['open', 'matched', 'verifying'] };
  if (from || to) f.eventAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  if (q) f.$text = { $search: q };
  if (lat !== undefined && lng !== undefined) f.publicLocation = { $geoWithin: { $centerSphere: [[lng, lat], (radiusKm || 10) / 6378.1] } };
  const [items, total] = await Promise.all([
    Item.find(f).sort(q ? { score: { $meta: 'textScore' } } : { eventAt: -1 }).skip((page - 1) * limit).limit(limit),
    Item.countDocuments(f),
  ]);
  res.json({ items: items.map((i) => publicItem(i, req.user?._id)), total, page, pages: Math.ceil(total / limit) });
}));

r.get('/mine', requireAuth, asyncHandler(async (req, res) => {
  const items = await Item.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ items: items.map((i) => publicItem(i, req.user._id)) });
}));

r.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  const doc = await Item.findById(req.params.id);
  if (!doc) throw new AppError(404, 'Report not found.');
  const item = publicItem(doc, req.user?._id);
  let matches = [];
  if (item.mine) {
    const ms = await Match.find({ [doc.type === 'lost' ? 'lostItem' : 'foundItem']: doc._id, status: { $ne: 'dismissed' } }).sort({ score: -1 }).limit(5);
    const others = await Item.find({ _id: { $in: ms.map((m) => (doc.type === 'lost' ? m.foundItem : m.lostItem)) } });
    const byId = Object.fromEntries(others.map((o) => [String(o._id), o]));
    matches = ms.flatMap((m) => {
      const other = byId[String(doc.type === 'lost' ? m.foundItem : m.lostItem)];
      return other ? [{ id: m._id, score: m.score, status: m.status, other: publicItem(other, req.user._id) }] : [];
    });
  }
  res.json({ item, matches });
}));

r.post('/', requireAuth, heavy, validate(createSchema), asyncHandler(async (req, res) => {
  const b = req.body;
  const caseNo = `RT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const coords = [b.lng, b.lat];
  const item = await mongoose.connection.transaction(async (session) => {
    await attachReportAssets(b.images, session);
    const [report] = await Item.create([{
      type: b.type, owner: req.user._id, caseNo, title: b.title, category: b.category, colors: b.colors, brand: b.brand, material: b.material,
      description: b.description, distinguishing: b.distinguishing, images: b.images, eventAt: b.eventAt,
      location: { type: 'Point', coordinates: coords }, locationLabel: b.locationLabel,
      publicLocation: { type: 'Point', coordinates: approximate(coords) }, publicLabel: b.publicLabel || 'Approximate area',
      private: { details: b.privateDetails, evidence: b.evidence },
    }], { session });
    return report;
  });
  const summary = await runReportPipeline(item._id).catch((e) => { console.error('[pipeline]', e.message); return null; });
  const current = await Item.findById(item._id);
  if (!current) throw new AppError(404, 'Report not found.');
  res.status(201).json({ item: publicItem(current, req.user._id), pipeline: summary });
}));

r.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new AppError(400, 'Invalid identifier.');
  await deleteReport(req.params.id, req.user._id);
  res.json({ ok: true });
}));

r.patch('/:id/status', requireAuth, validate(z.object({ status: z.enum(['open', 'closed']) }).strict()), asyncHandler(async (req, res) => {
  const item = await Item.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError(404, 'Report not found.');
  if (['recovering', 'recovered'].includes(item.status)) throw new AppError(409, 'This report is part of a recovery and cannot be changed.');
  item.status = req.body.status;
  await item.save();
  res.json({ item: publicItem(item, req.user._id) });
}));

/** Reset exhausted failed runs and resume the pipeline (idempotent for succeeded steps). */
r.post('/:id/rerun', requireAuth, heavy, asyncHandler(async (req, res) => {
  const item = await Item.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError(404, 'Report not found.');
  await AgentRun.updateMany({ item: item._id, status: 'failed' }, { $set: { attempts: 0 } });
  res.json({ pipeline: await runReportPipeline(item._id) });
}));
export default r;
