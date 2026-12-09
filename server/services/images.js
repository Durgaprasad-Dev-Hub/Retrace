import crypto from 'node:crypto';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';

if (config.cloudinary.enabled && config.cloudinary.cloudName) {
  cloudinary.config({ cloud_name: config.cloudinary.cloudName, api_key: config.cloudinary.apiKey, api_secret: config.cloudinary.apiSecret, secure: true });
}

/** Validate real file signature (not the client-declared MIME). */
export function detectFormat(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

/** Re-encode to WebP: compresses and strips EXIF/GPS metadata. */
export async function processImage(buf) {
  if (!detectFormat(buf)) throw new AppError(400, 'Only JPEG, PNG or WebP images are accepted.');
  const demo = !config.cloudinary.enabled;
  const width = demo ? 640 : 1280;
  const out = await sharp(buf, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: demo ? 60 : 78 })
    .toBuffer();
  return { buffer: out, mime: 'image/webp', hash: crypto.createHash('sha256').update(out).digest('hex') };
}

export async function storeImage({ buffer, mime, hash }) {
  if (!config.cloudinary.enabled) {
    // Clearly-labelled demo fallback: small compressed data URI persisted in MongoDB.
    return { url: `data:${mime};base64,${buffer.toString('base64')}`, publicId: `demo-${hash.slice(0, 12)}`, hash, demoStorage: true };
  }
  const res = await new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: 'retrace', resource_type: 'image', public_id: crypto.randomBytes(12).toString('hex'), overwrite: false }, (e, r) => (e ? reject(e) : resolve(r)))
      .end(buffer);
  });
  return { url: res.secure_url, publicId: res.public_id, hash };
}

export function managedAssetId(url) {
  const cloud = config.cloudinary.cloudName || (config.cloudinary.enabled && cloudinary.config().cloud_name);
  if (!cloud) return null;
  try {
    const parsed = new URL(url);
    if (parsed.origin !== 'https://res.cloudinary.com') return null;
    const path = decodeURIComponent(parsed.pathname);
    const prefix = `/${cloud}/image/upload/`;
    if (!path.startsWith(prefix)) return null;
    const parts = path.slice(prefix.length).split('/');
    const modifiers = parts.slice(0, -2);
    // Cloudinary delivery URLs may put transformations and a version before the public ID.
    const transforms = /^v\d+$/.test(modifiers.at(-1)) ? modifiers.slice(0, -1) : modifiers;
    if (transforms.some((segment) => !/^[a-z][a-z\d]{0,3}_/.test(segment))) return null;
    return /^(retrace\/[a-f0-9]{24})(?:\.[a-z0-9]+)?$/.exec(parts.slice(-2).join('/'))?.[1] || null;
  } catch {
    return null;
  }
}

export async function destroyReportAsset(id) {
  const result = await cloudinary.uploader.destroy(id, { resource_type: 'image', invalidate: true, timeout: 5000 });
  if (!['ok', 'not found'].includes(result?.result)) throw new Error('Cloudinary did not confirm removal');
}
