import mongoose from 'mongoose';
import Item from '../models/Item.js';
import Match from '../models/Match.js';
import Recovery from '../models/Recovery.js';
import VerificationSession from '../models/VerificationSession.js';
import Notification from '../models/Notification.js';
import AgentRun from '../models/AgentRun.js';
import { AppError } from '../utils/errors.js';
import { involvingReport, pairIds } from './reportTransactions.js';
import { cleanPendingReportAssets, queueUnusedReportAssets } from './reportAssets.js';

async function refreshPartnerStatus(id, session) {
  const pair = involvingReport(id);
  const verifying = await Match.exists({ ...pair, status: 'verifying' }).session(session);
  const matched = !verifying && await Match.exists({ ...pair, status: 'suggested' }).session(session);
  const status = verifying ? 'verifying' : matched ? 'matched' : 'open';
  await Item.updateOne({ _id: id, status: { $in: ['matched', 'verifying'] } }, { $set: { status } }, { session });
}

export async function deleteReport(id, owner) {
  await mongoose.connection.transaction(async (session) => {
    // The delete holds the report's write lock while checking active recovery and removing dependents.
    const item = await Item.findOneAndDelete({ _id: id, owner }).session(session);
    if (!item) throw new AppError(404, 'Report not found.');
    const pair = involvingReport(item._id);
    if (item.status === 'recovering' || await Recovery.exists({ ...pair, status: 'active' }).session(session)) {
      throw new AppError(409, 'This report is part of an active recovery and cannot be deleted.', 'active_recovery');
    }

    // Keep completed handovers and private conversations usable with a minimal report label.
    const label = { caseNo: item.caseNo, title: item.title };
    await Recovery.updateMany({ lostItem: item._id, status: { $ne: 'active' } }, { $set: { lostReport: label } }, { session });
    await Recovery.updateMany({ foundItem: item._id, status: { $ne: 'active' } }, { $set: { foundReport: label } }, { session });

    const matches = await Match.find(pair).select('lostItem foundItem').session(session);
    const matchIds = matches.map((match) => match._id);
    const verifications = await VerificationSession.find({ match: { $in: matchIds } }).select('_id').session(session);
    const verificationIds = verifications.map((record) => record._id);
    const notificationLinks = [`/items/${item._id}`, ...matchIds.map((key) => `/matches/${key}`), ...verificationIds.map((key) => `/verify/${key}`)];
    const agentKeys = [
      ...matchIds.flatMap((key) => [`notification:${key}`, `verification:${key}`]),
      ...verificationIds.map((key) => `recovery:${key}`),
    ];

    await Notification.deleteMany({ link: { $in: notificationLinks } }, { session });
    await AgentRun.deleteMany({ $or: [{ item: item._id }, { key: { $in: agentKeys } }] }, { session });
    await VerificationSession.deleteMany({ _id: { $in: verificationIds } }, { session });
    await Match.deleteMany({ _id: { $in: matchIds } }, { session });

    const partners = new Set(matches.flatMap(pairIds).map(String));
    partners.delete(String(item._id));
    for (const partner of partners) await refreshPartnerStatus(partner, session);
    await queueUnusedReportAssets(item.images, session);
  });

  // Cloudinary is external to MongoDB. The report is already deleted if cleanup must retry later.
  await cleanPendingReportAssets().catch(() => console.warn('[reports] Pending image cleanup could not be loaded'));
}
