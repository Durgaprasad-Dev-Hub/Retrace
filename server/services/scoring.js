import { haversineKm } from '../utils/geo.js';
import { tokenCosine, vectorCosine } from '../utils/text.js';

export const WEIGHTS = { image: 0.4, description: 0.3, location: 0.2, temporal: 0.1 };

export const locationScore = (km) => (km == null ? null : km > 50 ? 0 : km <= 0.2 ? 1 : Math.exp(-km / 5));

/** lost/found are Date or ISO. Found slightly before lost is tolerated; much earlier is implausible. */
export function temporalScore(lostAt, foundAt) {
  if (!lostAt || !foundAt) return null;
  const days = (new Date(foundAt) - new Date(lostAt)) / 864e5;
  if (Number.isNaN(days)) return null;
  if (days < -1) return 0.05;
  if (days < 0) return 0.8;
  return Math.exp(-days / 10);
}

const jaccard = (a = [], b = []) => {
  const A = new Set(a.map((x) => x.toLowerCase()));
  const B = new Set(b.map((x) => x.toLowerCase()));
  if (!A.size || !B.size) return null;
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / new Set([...A, ...B]).size;
};

/** Visual-attribute proxy used when direct image comparison is unavailable. */
export function attributeSimilarity(a, b) {
  const parts = [];
  if (a.category && b.category) parts.push([0.4, a.category === b.category ? 1 : 0]);
  const c = jaccard(a.colors, b.colors);
  if (c !== null) parts.push([0.3, c]);
  if (a.brand && b.brand) parts.push([0.2, a.brand.toLowerCase() === b.brand.toLowerCase() ? 1 : 0]);
  if (a.material && b.material) parts.push([0.1, a.material.toLowerCase() === b.material.toLowerCase() ? 1 : 0]);
  if (!parts.length) return null;
  const w = parts.reduce((s, [x]) => s + x, 0);
  return parts.reduce((s, [x, v]) => s + x * v, 0) / w;
}

export function descriptionSimilarity(a, b) {
  const v = vectorCosine(a.embedding, b.embedding);
  if (v !== null) return v;
  return tokenCosine(`${a.title} ${a.description}`, `${b.title} ${b.description}`);
}

/** Weighted score; missing factors are dropped and remaining weights renormalised. */
export function combine(parts) {
  const avail = Object.keys(WEIGHTS).filter((k) => typeof parts[k] === 'number' && !Number.isNaN(parts[k]));
  if (!avail.length) return { score: 0, weightsUsed: {}, missing: Object.keys(WEIGHTS) };
  const total = avail.reduce((s, k) => s + WEIGHTS[k], 0);
  const weightsUsed = {};
  let score = 0;
  for (const k of avail) {
    weightsUsed[k] = WEIGHTS[k] / total;
    score += weightsUsed[k] * Math.min(1, Math.max(0, parts[k]));
  }
  return { score: Math.round(score * 1000) / 1000, weightsUsed, missing: Object.keys(WEIGHTS).filter((k) => !avail.includes(k)) };
}

const label = (v) => (v >= 0.75 ? 'strong' : v >= 0.45 ? 'moderate' : 'weak');
export function explain(parts, { distanceKm, imageSource, missing }) {
  const out = [];
  if (typeof parts.image === 'number')
    out.push(`Appearance: ${label(parts.image)} agreement (${imageSource === 'gemini' ? 'direct image comparison' : 'category, colour, brand and material attributes'}).`);
  if (typeof parts.description === 'number') out.push(`Description: ${label(parts.description)} semantic overlap.`);
  if (typeof parts.location === 'number') out.push(`Location: reports are about ${distanceKm < 1 ? 'under 1' : distanceKm.toFixed(1)} km apart (${label(parts.location)}).`);
  if (typeof parts.temporal === 'number') out.push(`Timing: ${label(parts.temporal)} compatibility between loss and discovery dates.`);
  if (missing?.length) out.push(`Not available and excluded from the score: ${missing.join(', ')}.`);
  out.push('This is a similarity ranking, not a probability that the item is yours. Ownership is confirmed only through verification.');
  return out;
}

export { haversineKm };
