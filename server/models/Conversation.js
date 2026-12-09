import mongoose from 'mongoose';
const { Schema } = mongoose;
const s = new Schema(
  {
    recovery: { type: Schema.Types.ObjectId, ref: 'Recovery', required: true, unique: true },
    participants: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
  },
  { timestamps: true },
);
export default mongoose.models.Conversation || mongoose.model('Conversation', s);
