import mongoose from 'mongoose';
const { Schema } = mongoose;
const point = { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } };

export const CATEGORIES = ['phone', 'wallet', 'keys', 'bag', 'watch', 'jewelry', 'laptop', 'headphones', 'clothing', 'documents', 'umbrella', 'glasses', 'other'];

const s = new Schema(
  {
    type: { type: String, enum: ['lost', 'found'], required: true },
    status: { type: String, enum: ['open', 'matched', 'verifying', 'recovering', 'recovered', 'closed'], default: 'open' },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    caseNo: { type: String, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    colors: [String],
    brand: { type: String, default: '', maxlength: 60 },
    material: { type: String, default: '', maxlength: 60 },
    description: { type: String, default: '', maxlength: 1500 },
    distinguishing: [String],
    images: [{ _id: false, url: String, publicId: String, hash: String }],
    eventAt: { type: Date, required: true },
    location: { ...{ type: point.type, coordinates: point.coordinates } }, // exact, never exposed publicly
    locationLabel: { type: String, default: '', maxlength: 160 }, // exact label, owner-only
    publicLocation: { ...{ type: point.type, coordinates: point.coordinates } }, // ~1 km rounded
    publicLabel: { type: String, default: '', maxlength: 160 },
    private: {
      type: new Schema({ details: { type: String, default: '', maxlength: 1000 }, evidence: [{ _id: false, label: String, value: String }] }, { _id: false }),
      select: false,
    },
    vision: { source: String, extractedAt: Date, shape: String },
    embedding: { type: [Number], select: false },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
s.index({ location: '2dsphere' });
s.index({ publicLocation: '2dsphere' });
s.index({ title: 'text', description: 'text', brand: 'text', publicLabel: 'text' }, { weights: { title: 5, brand: 3, description: 2, publicLabel: 1 } });
s.index({ type: 1, status: 1, category: 1, eventAt: -1 });
s.index({ owner: 1, type: 1, createdAt: -1 });
export default mongoose.models.Item || mongoose.model('Item', s);
