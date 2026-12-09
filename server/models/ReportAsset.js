import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: String,
  state: { type: String, enum: ['live', 'pending', 'deleted'], default: 'live', index: true },
  revision: { type: Number, default: 0 },
});

export default mongoose.models.ReportAsset || mongoose.model('ReportAsset', schema);
