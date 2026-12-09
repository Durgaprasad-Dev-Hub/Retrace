import mongoose from 'mongoose';
const { Schema } = mongoose;
const s = new Schema(
  {
    key: { type: String, required: true, unique: true }, // idempotency key: agent:scope
    agent: { type: String, enum: ['vision', 'matching', 'verification', 'notification', 'recovery'], required: true },
    item: { type: Schema.Types.ObjectId, ref: 'Item', index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    status: { type: String, enum: ['running', 'succeeded', 'failed', 'skipped'], default: 'running' },
    attempts: { type: Number, default: 0 },
    startedAt: Date,
    finishedAt: Date,
    decision: String,
    output: Schema.Types.Mixed,
    error: String,
    events: [{ _id: false, at: Date, message: String }],
  },
  { timestamps: true },
);
s.index({ user: 1, createdAt: -1 });
export default mongoose.models.AgentRun || mongoose.model('AgentRun', s);
