import mongoose from 'mongoose';
const s = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  value: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }, // TTL 30 days
});
export default mongoose.models.AiCache || mongoose.model('AiCache', s);
