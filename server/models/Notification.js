import mongoose from 'mongoose';
const { Schema } = mongoose;
const s = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['match', 'verification', 'recovery', 'system'], required: true },
    title: { type: String, required: true, maxlength: 140 },
    body: { type: String, default: '', maxlength: 400 },
    link: { type: String, default: '' },
    dedupeKey: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);
s.index({ user: 1, dedupeKey: 1 }, { unique: true });
s.index({ user: 1, read: 1, createdAt: -1 });
export default mongoose.models.Notification || mongoose.model('Notification', s);
