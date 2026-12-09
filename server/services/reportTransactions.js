import mongoose from 'mongoose';
import Item from '../models/Item.js';
import { AppError } from '../utils/errors.js';

export const pairIds = (match) => [match.lostItem, match.foundItem];
export const involvingReport = (id) => ({ $or: [{ lostItem: id }, { foundItem: id }] });

/** A transactional write makes related inserts conflict with a concurrent report deletion. */
export async function lockReports(ids, session) {
  const distinct = [...new Set(ids.map(String))];
  const result = await Item.updateMany({ _id: { $in: distinct } }, { $inc: { __v: 1 } }, { session, timestamps: false });
  if (result.matchedCount !== distinct.length) {
    throw new AppError(404, 'A report is no longer available.', 'report_unavailable');
  }
}

export function withReports(ids, work) {
  return mongoose.connection.transaction(async (session) => {
    await lockReports(ids, session);
    return work(session);
  });
}
