import mongoose from 'mongoose';
const { Schema } = mongoose;
const s = new Schema(
  {
    match: { type: Schema.Types.ObjectId, ref: 'Match', required: true, unique: true },
    lostItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    foundItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    finder: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['active', 'completed', 'cancelled'], default: 'active' },
    meetingSuggestions: [String],
    otp: {
      type: new Schema({ hash: String, expiresAt: Date, attempts: { type: Number, default: 0 }, usedAt: Date, issuedAt: Date }, { _id: false }),
      select: false,
    },
    completedAt: Date,
  },
  { timestamps: true },
);
export default mongoose.models.Recovery || mongoose.model('Recovery', s);
