import mongoose from 'mongoose';
import { config } from './config.js';

mongoose.set('strictQuery', true);

let cached = null;

/** Reuses one connection per process (important on Cloud Run instances). */
export async function connectDb() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!cached) {
    cached = mongoose
      .connect(config.mongoUri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 })
      .then((m) => m.connection)
      .catch((e) => {
        cached = null;
        throw e;
      });
  }
  return cached;
}
