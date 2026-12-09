import mongoose from 'mongoose';
const { Schema } = mongoose;
const s = new Schema(
  {
    match: { type: Schema.Types.ObjectId, ref: 'Match', required: true, unique: true },
    claimant: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    finder: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questions: [{ _id: false, id: String, text: String }],
    // Expected answers: never selected by default, never serialised to clients.
    expected: { type: [{ _id: false, id: String, answer: String }], select: false },
    status: { type: String, enum: ['pending', 'verified', 'needs_review', 'rejected', 'locked'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    submitted: { type: [{ _id: false, id: String, answer: String }], select: false },
    scores: { type: [{ _id: false, id: String, score: Number }], select: false },
    overall: Number,
    reviewNote: String,
    decidedAt: Date,
  },
  { timestamps: true },
);
export default mongoose.models.VerificationSession || mongoose.model('VerificationSession', s);
