const STOP = new Set('a an the and or of to in on at with for is it its was were be been this that my i me our from by as has have had very'.split(' '));

export const normalize = (s = '') =>
  String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

export const tokens = (s = '') => normalize(s).split(' ').filter((t) => t && !STOP.has(t));

export function tokenCosine(a, b) {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return null;
  const fa = new Map();
  const fb = new Map();
  ta.forEach((t) => fa.set(t, (fa.get(t) || 0) + 1));
  tb.forEach((t) => fb.set(t, (fb.get(t) || 0) + 1));
  let dot = 0;
  for (const [t, v] of fa) if (fb.has(t)) dot += v * fb.get(t);
  const na = Math.sqrt([...fa.values()].reduce((s, v) => s + v * v, 0));
  const nb = Math.sqrt([...fb.values()].reduce((s, v) => s + v * v, 0));
  return na && nb ? dot / (na * nb) : null;
}

export function vectorCosine(a, b) {
  if (!a?.length || !b?.length || a.length !== b.length) return null;
  let d = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    d += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? Math.max(0, d / Math.sqrt(na * nb)) : null;
}

export function levenshteinRatio(a, b) {
  if (!a.length && !b.length) return 1;
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - m[a.length][b.length] / Math.max(a.length, b.length);
}
