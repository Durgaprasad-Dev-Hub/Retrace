import Item from '../models/Item.js';
import Match from '../models/Match.js';
import AiCache from '../models/AiCache.js';
import { aiEnabled, generateJson, loadImage } from '../services/gemini.js';
import { attributeSimilarity, combine, descriptionSimilarity, explain, locationScore, temporalScore, haversineKm } from '../services/scoring.js';
import { withReports } from '../services/reportTransactions.js';

export const THRESHOLD = 0.35;
const MAX_RESULTS = 5;
const RADIUS_KM = 25;
const WINDOW_DAYS = 45;

async function compareImages(a, b) {
  const [ha, hb] = [a.images[0].hash, b.images[0].hash];
  const key = `imgcmp:${[ha, hb].sort().join(':')}`;
  const hit = await AiCache.findOne({ key }).lean();
  if (hit) return hit.value;
  const [ia, ib] = await Promise.all([loadImage(a.images[0].url), loadImage(b.images[0].url)]);
  if (!ia || !ib) return null;
  const out = await generateJson({
    images: [ia, ib],
    prompt: 'Do these two photos show the same physical object? Rate similarity 0..1 using distinctive features (shape, colour, wear, marks), ignoring background. Return {similarity}.',
    schema: { type: 'OBJECT', properties: { similarity: { type: 'NUMBER' } }, required: ['similarity'] },
  });
  const value = Math.min(1, Math.max(0, Number(out.similarity)));
  await AiCache.updateOne({ key }, { $set: { value } }, { upsert: true }).catch(() => {});
  return value;
}

/** Cheap indexed retrieval first (geo + type + category + time), expensive comparison only for the top few. */
export async function findCandidates(item) {
  const opposite = item.type === 'lost' ? 'found' : 'lost';
  const t = new Date(item.eventAt).getTime();
  const q = {
    type: opposite,
    status: { $in: ['open', 'matched'] },
    owner: { $ne: item.owner },
    eventAt: { $gte: new Date(t - WINDOW_DAYS * 864e5), $lte: new Date(t + WINDOW_DAYS * 864e5) },
    location: { $geoWithin: { $centerSphere: [item.location.coordinates, RADIUS_KM / 6378.1] } },
  };
  if (item.category !== 'other') q.category = { $in: [item.category, 'other'] };
  return Item.find(q).select('+embedding').sort({ eventAt: -1 }).limit(25);
}

export function scorePair(item, cand, imageOverride) {
  const [lost, found] = item.type === 'lost' ? [item, cand] : [cand, item];
  const km = haversineKm(item.location.coordinates, cand.location.coordinates);
  const parts = {
    image: imageOverride ?? attributeSimilarity(item, cand),
    description: descriptionSimilarity(item, cand),
    location: locationScore(km),
    temporal: temporalScore(lost.eventAt, found.eventAt),
  };
  const c = combine(parts);
  return { lost, found, km, parts, ...c };
}

export async function matchingAgent(itemId, log) {
  const item = await Item.findById(itemId).select('+embedding');
  if (!item) return { decision: 'Report no longer exists', output: { matchIds: [], newMatchIds: [], considered: 0 } };
  const candidates = await findCandidates(item);
  await log(`Retrieved ${candidates.length} indexed candidates within ${RADIUS_KM} km`);
  let scored = candidates.map((c) => ({ c, ...scorePair(item, c), imageSource: 'attributes' }));
  scored.sort((a, b) => b.score - a.score);

  if (aiEnabled() && item.images?.[0]?.hash) {
    for (const s of scored.slice(0, 3)) {
      if (!s.c.images?.[0]?.hash) continue;
      try {
        const sim = await compareImages(item, s.c);
        if (typeof sim === 'number') Object.assign(s, scorePair(item, s.c, sim), { imageSource: 'gemini' });
      } catch (e) { await log(`Direct image comparison skipped: ${e.message}`); }
    }
    scored.sort((a, b) => b.score - a.score);
  }
  const keep = scored.filter((s) => s.score >= THRESHOLD).slice(0, MAX_RESULTS);
  const created = [];
  const all = [];
  let bestScore;
  for (const s of keep) {
    const hasImg = typeof s.parts.image === 'number';
    const doc = {
      lostOwner: s.lost.owner, foundOwner: s.found.owner, score: s.score, breakdown: s.parts, weightsUsed: s.weightsUsed,
      imageSource: hasImg ? s.imageSource : 'none', distanceKm: Math.round(s.km * 100) / 100,
      explanation: explain(s.parts, { distanceKm: s.km, imageSource: s.imageSource, missing: s.missing }),
    };
    let res;
    try {
      res = await withReports([s.lost._id, s.found._id], async (session) => {
        const match = await Match.findOneAndUpdate(
          { lostItem: s.lost._id, foundItem: s.found._id },
          { $set: doc, $setOnInsert: { status: 'suggested' } },
          { upsert: true, new: true, includeResultMetadata: true, session },
        );
        await Item.updateOne({ _id: item._id, status: 'open' }, { $set: { status: 'matched' } }, { session });
        return match;
      });
    } catch (error) {
      if (error.code === 'report_unavailable') continue;
      throw error;
    }
    all.push(String(res.value._id));
    bestScore ??= s.score;
    if (!res.lastErrorObject?.updatedExisting) created.push(String(res.value._id));
  }
  return {
    decision: all.length ? `Ranked ${all.length} potential match(es); best similarity ${Math.round(bestScore * 100)}` : 'No candidate cleared the similarity threshold',
    output: { matchIds: all, newMatchIds: created, considered: candidates.length },
  };
}
