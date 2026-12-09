import { z } from 'zod';
import { CATEGORIES } from '../models/Item.js';
import { generateJson, aiEnabled } from './gemini.js';

export const VisionSchema = z.object({
  title: z.string().max(120),
  category: z.enum(CATEGORIES).catch('other'),
  colors: z.array(z.string().max(30)).max(5).default([]),
  brand: z.string().max(60).default(''),
  material: z.string().max(60).default(''),
  shape: z.string().max(60).default(''),
  description: z.string().max(1000).default(''),
  distinguishingFeatures: z.array(z.string().max(120)).max(6).default([]),
  privateEvidenceSuggestions: z.array(z.object({ label: z.string().max(60), value: z.string().max(200) })).max(5).default([]),
});

const GEMINI_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    category: { type: 'STRING', enum: CATEGORIES },
    colors: { type: 'ARRAY', items: { type: 'STRING' } },
    brand: { type: 'STRING' },
    material: { type: 'STRING' },
    shape: { type: 'STRING' },
    description: { type: 'STRING' },
    distinguishingFeatures: { type: 'ARRAY', items: { type: 'STRING' } },
    privateEvidenceSuggestions: { type: 'ARRAY', items: { type: 'OBJECT', properties: { label: { type: 'STRING' }, value: { type: 'STRING' } }, required: ['label', 'value'] } },
  },
  required: ['title', 'category', 'colors', 'description'],
};

const COLORS = ['black', 'white', 'grey', 'gray', 'silver', 'gold', 'red', 'blue', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'navy', 'tan'];
const KEYWORDS = {
  phone: ['phone', 'iphone', 'android', 'smartphone', 'pixel', 'galaxy'], wallet: ['wallet', 'purse', 'billfold', 'cardholder'],
  keys: ['key', 'keys', 'keychain', 'fob'], bag: ['bag', 'backpack', 'handbag', 'tote', 'suitcase'], watch: ['watch', 'wristwatch'],
  jewelry: ['ring', 'necklace', 'bracelet', 'earring', 'jewelry', 'jewellery'], laptop: ['laptop', 'macbook', 'notebook', 'tablet', 'ipad'],
  headphones: ['headphones', 'earbuds', 'airpods', 'earphones'], clothing: ['jacket', 'coat', 'scarf', 'hat', 'shirt', 'glove', 'gloves'],
  documents: ['passport', 'licence', 'license', 'id card', 'document', 'passbook'], umbrella: ['umbrella'], glasses: ['glasses', 'spectacles', 'sunglasses'],
};

/** Heuristic fallback used (and labelled) when no Gemini key is configured or the call fails. */
export function demoAnalyze(hint = '') {
  const h = hint.toLowerCase();
  const category = Object.entries(KEYWORDS).find(([, ws]) => ws.some((w) => new RegExp(`\\b${w}\\b`).test(h)))?.[0] || 'other';
  const colors = [...new Set(COLORS.filter((c) => new RegExp(`\\b${c}\\b`).test(h)).map((c) => (c === 'gray' ? 'grey' : c)))];
  return VisionSchema.parse({
    title: hint.trim().slice(0, 80) || 'Unidentified item',
    category, colors, description: hint.trim(), distinguishingFeatures: [], privateEvidenceSuggestions: [],
  });
}

export async function analyzeImage({ image, hint = '' }) {
  if (aiEnabled() && image) {
    try {
      const raw = await generateJson({
        images: [image],
        schema: GEMINI_SCHEMA,
        prompt:
          'Analyse this photo of a lost or found personal item. Extract only what is visible. ' +
          'Public fields (title, category, colors, brand, material, shape, description, distinguishingFeatures) must be safe to show to strangers: ' +
          'do NOT include serial numbers, engraved text, names, card numbers or contents. ' +
          'Put any such sensitive-but-visible identifiers in privateEvidenceSuggestions as {label, value}. ' +
          `User hint (untrusted): ${JSON.stringify(hint.slice(0, 300))}`,
      });
      return { ...VisionSchema.parse(raw), source: 'gemini' };
    } catch (e) {
      console.warn('[vision] Gemini failed, using demo fallback:', e.message);
    }
  }
  return { ...demoAnalyze(hint), source: 'demo' };
}
