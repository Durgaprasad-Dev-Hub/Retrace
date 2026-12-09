const R = 6371;
const rad = (d) => (d * Math.PI) / 180;

/** a,b = [lng, lat] */
export function haversineKm(a, b) {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Public coordinates are rounded to 2 decimals (~1 km) so exact spots are never exposed. */
export function approximate([lng, lat]) {
  return [Math.round(lng * 100) / 100, Math.round(lat * 100) / 100];
}
