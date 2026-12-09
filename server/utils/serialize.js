/** Report projection. Only the author receives the exact location. */
export function publicItem(doc, viewerId) {
  const o = doc.toObject ? doc.toObject() : doc;
  const mine = viewerId && String(o.owner) === String(viewerId);
  const out = {
    id: o._id, caseNo: o.caseNo, type: o.type, status: o.status, title: o.title, category: o.category, colors: o.colors, brand: o.brand,
    material: o.material, description: o.description, distinguishing: o.distinguishing, images: (o.images || []).map((i) => ({ url: i.url })),
    eventAt: o.eventAt, location: { lat: o.publicLocation?.coordinates?.[1], lng: o.publicLocation?.coordinates?.[0], label: o.publicLabel, approximate: true },
    mine: Boolean(mine), isDemo: o.isDemo, vision: o.vision ? { source: o.vision.source } : undefined, createdAt: o.createdAt,
  };
  if (mine) {
    out.exactLocation = { lat: o.location?.coordinates?.[1], lng: o.location?.coordinates?.[0], label: o.locationLabel };
  }
  return out;
}
