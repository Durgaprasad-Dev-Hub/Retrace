import 'dotenv/config';

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

export const config = {
  env,
  isProd,
  isTest: env === 'test',
  port: Number(process.env.PORT) || 8080,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || (isProd ? '' : 'dev-only-secret-change-me-dev-only-secret'),
  otpSecret: process.env.OTP_SECRET || process.env.JWT_SECRET || 'dev-only-otp-secret',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  gemini: {
    key: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    embedModel: process.env.GEMINI_EMBED_MODEL || 'text-embedding-004',
  },
  cloudinary: {
    enabled: Boolean(
      process.env.CLOUDINARY_URL ||
        (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
    ),
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  email: { resendKey: process.env.RESEND_API_KEY || '', from: process.env.MAIL_FROM || 'RETRACE <onboarding@resend.dev>' },
  limits: { verificationAttempts: 3, otpAttempts: 5, otpTtlMs: 30 * 60 * 1000, maxImageBytes: 5 * 1024 * 1024 },
};

export function assertConfig() {
  const missing = [];
  if (!config.mongoUri) missing.push('MONGODB_URI');
  if (isProd && config.jwtSecret.length < 32) missing.push('JWT_SECRET (min 32 chars)');
  if (missing.length) throw new Error(`Missing/invalid configuration: ${missing.join(', ')}`);
}
