import crypto from 'node:crypto';
import Item from '../models/Item.js';
import AiCache from '../models/AiCache.js';
import { analyzeImage } from '../services/vision.js';
import { aiEnabled, embedText, loadImage } from '../services/gemini.js';

export const embeddingText = (i) => [i.title, i.brand, i.material, (i.colors || []).join(' '), i.description, (i.distinguishing || []).join(' ')].filter(Boolean).join('. ');

export async function cachedVision(hash, producer) {
  if (!hash) return { value: await producer(), cached: false };
  const hit = await AiCache.findOne({ key: `vision:${hash}` }).lean();
  if (hit) return { value: hit.value, cached: true };
  const value = await producer();
  await AiCache.updateOne({ key: `vision:${hash}` }, { $set: { value } }, { upsert: true }).catch(() => {});
  return { value, cached: false };
}

/** Vision Agent: fills missing public attributes and an embedding; public vs private stays separated. */
export async function visionAgent(item, log) {
  const doc = await Item.findById(item._id || item);
  const img = doc.images?.[0];
  let source = 'user';
  let cached = false;
  if (img) {
    const { value, cached: c } = await cachedVision(img.hash, async () => analyzeImage({ image: await loadImage(img.url), hint: `${doc.title}. ${doc.description}` }));
    cached = c;
    source = value.source;
    await log(c ? 'Vision cache hit: no AI call needed' : `Image analysed (${value.source})`);
    if (!doc.colors?.length) doc.colors = value.colors;
    if (!doc.brand) doc.brand = value.brand;
    if (!doc.material) doc.material = value.material;
    if (!doc.distinguishing?.length) doc.distinguishing = value.distinguishingFeatures;
    doc.vision = { source, extractedAt: new Date(), shape: value.shape };
  } else {
    await log('No image supplied; using details written by the reporter');
    doc.vision = { source: 'user', extractedAt: new Date() };
  }
  let embedded = false;
  if (aiEnabled()) {
    const text = embeddingText(doc);
    const key = `emb:${crypto.createHash('sha256').update(text).digest('hex')}`;
    let hit = await AiCache.findOne({ key }).lean();
    if (!hit) {
      try {
        const v = await embedText(text);
        if (v) { hit = { value: v }; await AiCache.updateOne({ key }, { $set: { value: v } }, { upsert: true }).catch(() => {}); }
      } catch (e) { await log(`Embedding skipped: ${e.message}`); }
    }
    if (hit) { doc.embedding = hit.value; embedded = true; }
  }
  await doc.save();
  return { decision: `Extracted attributes (${source}${cached ? ', cached' : ''})${embedded ? ' + embedding' : ''}`, output: { source, cached, embedded } };
}
