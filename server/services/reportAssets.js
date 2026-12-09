import Item from '../models/Item.js';
import ReportAsset from '../models/ReportAsset.js';
import { AppError } from '../utils/errors.js';
import { destroyReportAsset, managedAssetId } from './images.js';
import { config } from '../config.js';

const assetIds = (images) => [...new Set((images || []).map(({ url }) => managedAssetId(url)).filter(Boolean))].sort();

function assetReferences(id) {
  // Existing clients can omit publicId or use an encoded or transformed URL for the same image.
  const path = [...`/${id}`].map((char) => `(?:${char}|%${char.charCodeAt(0).toString(16)})`).join('');
  return { $or: [{ 'images.publicId': id }, { 'images.url': { $regex: `^https://res\\.cloudinary\\.com/[^/?#]+/image/upload[^?#]*${path}(?:(?:\\.|%2e)[a-z0-9%]+)?(?:[?#].*)?$`, $options: 'i' } }] };
}

function lockAsset(id, session) {
  return ReportAsset.findOneAndUpdate({ _id: id }, { $inc: { revision: 1 } }, { upsert: true, new: true, session });
}

export async function attachReportAssets(images, session) {
  for (const id of assetIds(images)) {
    const asset = await lockAsset(id, session);
    if (asset.state !== 'live') throw new AppError(409, 'A selected photo is no longer available. Upload it again.', 'photo_removed');
  }
}

/** A pending asset cannot be attached to a new report while its external deletion is in flight. */
export async function queueUnusedReportAssets(images, session) {
  for (const id of assetIds(images)) {
    const asset = await lockAsset(id, session);
    if (asset.state !== 'live' || await Item.exists(assetReferences(id)).session(session)) continue;
    await ReportAsset.updateOne({ _id: id }, { $set: { state: 'pending' } }, { session });
  }
}

/** Run outside the transaction. Leave failures pending so a later report deletion can retry them. */
export async function cleanPendingReportAssets() {
  if (!config.cloudinary.enabled) return;
  const assets = await ReportAsset.find({ state: 'pending' }).limit(10);
  await Promise.all(assets.map(async (asset) => {
    try {
      if (!/^retrace\/[a-f0-9]{24}$/.test(asset._id) || await Item.exists(assetReferences(asset._id))) return;
      await destroyReportAsset(asset._id);
      await ReportAsset.updateOne({ _id: asset._id, state: 'pending' }, { $set: { state: 'deleted' } });
    } catch {
      console.warn('[reports] Cloudinary removal is pending for an unused report asset');
    }
  }));
}
