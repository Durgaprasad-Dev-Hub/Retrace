import mongoose from 'mongoose';
const s = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true, maxlength: 20, default: '' },
    emailAlerts: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
s.methods.toPublic = function () {
  return { id: this._id, name: this.name, email: this.email, phone: this.phone, emailAlerts: this.emailAlerts };
};
export default mongoose.models.User || mongoose.model('User', s);
