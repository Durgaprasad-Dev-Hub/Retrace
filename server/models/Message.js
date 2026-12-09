import mongoose from 'mongoose';
const { Schema } = mongoose;
const s = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 1000 },
  },
  { timestamps: true },
);
s.index({ conversation: 1, createdAt: 1 });
export default mongoose.models.Message || mongoose.model('Message', s);
