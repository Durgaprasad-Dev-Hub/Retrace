import mongoose from 'mongoose';
const { Schema } = mongoose;
const s = new Schema(
  {
    lostItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    foundItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    lostOwner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    foundOwner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    score: { type: Number, required: true }, // weighted similarity 0..1 (NOT a calibrated probability)
    breakdown: { image: Number, description: Number, location: Number, temporal: Number }, // null => unavailable
    weightsUsed: { image: Number, description: Number, location: Number, temporal: Number },
    imageSource: { type: String, enum: ['gemini', 'attributes', 'none'], default: 'none' },
    explanation: [String],
    distanceKm: Number,
    status: { type: String, enum: ['suggested', 'verifying', 'verified', 'recovered', 'dismissed'], default: 'suggested' },
  },
  { timestamps: true },
);
s.index({ lostItem: 1, foundItem: 1 }, { unique: true });
s.index({ foundItem: 1 });
s.index({ score: -1 });
export default mongoose.models.Match || mongoose.model('Match', s);
