import { Router } from 'express';
import { z } from 'zod';
import Match from '../models/Match.js';
import Item from '../models/Item.js';
import VerificationSession from '../models/VerificationSession.js';
import Notification from '../models/Notification.js';
import Recovery from '../models/Recovery.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import AgentRun from '../models/AgentRun.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/security.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { publicItem } from '../utils/serialize.js';
import { runAgent } from '../agents/orchestrator.js';
import { verificationStartAgent, evaluateSubmission } from '../agents/verificationAgent.js';
import { issueRecoveryOtp, completeRecovery, startRecoveryFor } from '../agents/recoveryAgent.js';
import { checkOtp } from '../utils/otp.js';
import { config } from '../config.js';
import { pairIds, withReports } from '../services/reportTransactions.js';

export const matches = Router();
export const verification = Router();
export const notifications = Router();
export const recoveries = Router();
export const agents = Router();
const idParam = (id) => /^[a-f0-9]{24}$/i.test(id);
const guard = (req, _res, next) => (idParam(req.params.id) ? next() : next(new AppError(400, 'Invalid identifier.')));

// ---------- Matches ----------
matches.use(requireAuth);
matches.get('/mine', asyncHandler(async (req, res) => {
  const ms = await Match.find({ $or: [{ lostOwner: req.user._id }, { foundOwner: req.user._id }], status: { $ne: 'dismissed' } }).sort({ score: -1 }).limit(50);
  const items = await Item.find({ _id: { $in: ms.flatMap((m) => [m.lostItem, m.foundItem]) } });
  const by = Object.fromEntries(items.map((i) => [String(i._id), i]));
  res.json({ matches: ms.filter((m) => by[String(m.lostItem)] && by[String(m.foundItem)]).map((m) => ({ id: m._id, score: m.score, status: m.status, role: String(m.lostOwner) === String(req.user._id) ? 'owner' : 'finder', lost: publicItem(by[String(m.lostItem)], req.user._id), found: publicItem(by[String(m.foundItem)], req.user._id) })) });
}));
matches.get('/:id', guard, asyncHandler(async (req, res) => {
  const m = await Match.findById(req.params.id);
  const mine = m && [String(m.lostOwner), String(m.foundOwner)].includes(String(req.user._id));
  if (!mine) throw new AppError(404, 'Match not found.');
  const [lost, found, session, rec] = await Promise.all([Item.findById(m.lostItem), Item.findById(m.foundItem), VerificationSession.findOne({ match: m._id }), Recovery.findOne({ match: m._id })]);
  if (!lost || !found) throw new AppError(404, 'Match not found.');
  res.json({
    match: { id: m._id, score: m.score, status: m.status, breakdown: m.breakdown, weightsUsed: m.weightsUsed, explanation: m.explanation, imageSource: m.imageSource, distanceKm: m.distanceKm,
      role: String(m.lostOwner) === String(req.user._id) ? 'owner' : 'finder', verificationId: session?._id, recoveryId: rec?._id },
    lost: publicItem(lost, req.user._id), found: publicItem(found, req.user._id),
  });
}));
matches.post('/:id/dismiss', guard, asyncHandler(async (req, res) => {
  const m = await Match.findOne({ _id: req.params.id, lostOwner: req.user._id, status: 'suggested' });
  if (!m) throw new AppError(404, 'Match not found or not dismissable.');
  m.status = 'dismissed';
  await m.save();
  res.json({ ok: true });
}));

// ---------- Verification ----------
verification.use(requireAuth);
const view = (s, userId) => {
  const claimant = String(s.claimant) === String(userId);
  return {
    id: s._id, matchId: s.match, role: claimant ? 'claimant' : 'finder', status: s.status, attempts: s.attempts, attemptsLeft: Math.max(0, s.maxAttempts - s.attempts),
    questions: claimant ? s.questions : [], reviewNote: s.reviewNote,
    // The finder owns the private evidence, so they (and only they) see the Q&A when a human review is needed.
    review: !claimant && s.status === 'needs_review' && s.submitted ? s.questions.map((q) => ({ question: q.text, answer: s.submitted.find((a) => a.id === q.id)?.answer || '' })) : undefined,
  };
};
verification.get('/mine', asyncHandler(async (req, res) => {
  const ss = await VerificationSession.find({ $or: [{ claimant: req.user._id }, { finder: req.user._id }] }).sort({ createdAt: -1 }).limit(50);
  res.json({ sessions: ss.map((s) => view(s, req.user._id)) });
}));
verification.post('/', validate(z.object({ matchId: z.string().regex(/^[a-f0-9]{24}$/i) }).strict()), asyncHandler(async (req, res) => {
  const m = await Match.findById(req.body.matchId);
  if (!m || String(m.lostOwner) !== String(req.user._id)) throw new AppError(403, 'Only the owner of the lost report can start verification.');
  if (['dismissed', 'recovered'].includes(m.status)) throw new AppError(409, 'This match is closed.');
  const run = await runAgent({ agent: 'verification', scope: String(m._id), item: m.lostItem, user: req.user._id, reports: pairIds(m), maxAttempts: 2, fn: () => verificationStartAgent(m._id, req.user._id) });
  if (run.error?.code === 'report_unavailable') throw run.error;
  const s = await VerificationSession.findOne({ match: m._id });
  if (!s) throw new AppError(503, 'Verification could not be prepared. Try again shortly.');
  res.status(201).json({ session: view(s, req.user._id) });
}));
verification.get('/:id', guard, asyncHandler(async (req, res) => {
  const s = await VerificationSession.findById(req.params.id).select('+submitted');
  if (!s || ![String(s.claimant), String(s.finder)].includes(String(req.user._id))) throw new AppError(404, 'Verification not found.');
  const rec = s.status === 'verified' ? await Recovery.findOne({ match: s.match }) : null;
  res.json({ session: { ...view(s, req.user._id), recoveryId: rec?._id } });
}));
verification.post('/:id/answer', guard, validate(z.object({ answers: z.array(z.object({ id: z.string().max(8), answer: z.string().trim().max(300) })).min(1).max(5) }).strict()), asyncHandler(async (req, res) => {
  const s = await VerificationSession.findById(req.params.id);
  if (!s || String(s.claimant) !== String(req.user._id)) throw new AppError(404, 'Verification not found.');
  if (s.status !== 'pending') throw new AppError(409, `This verification is ${s.status.replace('_', ' ')}.`);
  if (s.attempts >= s.maxAttempts) throw new AppError(429, 'No attempts left.');
  const valid = new Set(s.questions.map((q) => q.id));
  if (!req.body.answers.every((a) => valid.has(a.id)) || req.body.answers.length !== s.questions.length) throw new AppError(400, 'Answer every question.');
  const out = await evaluateSubmission(s._id, req.body.answers);
  if (!out) throw new AppError(409, 'This verification is no longer accepting answers.');
  res.json({ session: view(out, req.user._id) });
}));
verification.post('/:id/review', guard, validate(z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().max(300).optional() }).strict()), asyncHandler(async (req, res) => {
  const s = await VerificationSession.findOne({ _id: req.params.id, finder: req.user._id, status: 'needs_review' });
  if (!s) throw new AppError(404, 'Nothing to review.');
  const match = await Match.findById(s.match);
  if (!match) throw new AppError(404, 'Nothing to review.');
  s.status = req.body.decision === 'approve' ? 'verified' : 'rejected';
  s.reviewNote = req.body.note;
  s.decidedAt = new Date();
  await withReports(pairIds(match), (session) => s.save({ session }));
  if (s.status === 'verified') await startRecoveryFor(s);
  res.json({ session: view(s, req.user._id) });
}));

// ---------- Notifications ----------
notifications.use(requireAuth);
notifications.get('/', asyncHandler(async (req, res) => {
  const [list, unread] = await Promise.all([Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50), Notification.countDocuments({ user: req.user._id, read: false })]);
  res.json({ notifications: list.map((n) => ({ id: n._id, kind: n.kind, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt })), unread });
}));
notifications.post('/read-all', asyncHandler(async (req, res) => { await Notification.updateMany({ user: req.user._id, read: false }, { read: true }); res.json({ ok: true }); }));
notifications.post('/:id/read', guard, asyncHandler(async (req, res) => { await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true }); res.json({ ok: true }); }));

// ---------- Recoveries ----------
recoveries.use(requireAuth);
function recoveryReport(rec, side, item, viewerId) {
  if (item) return publicItem(item, viewerId);
  const label = rec[`${side}Report`];
  return { id: rec[`${side}Item`], caseNo: label?.caseNo, title: label?.title || 'Removed report', type: side, status: rec.status === 'completed' ? 'recovered' : 'closed', archived: true };
}

async function loadRec(req) {
  if (!idParam(req.params.id)) throw new AppError(400, 'Invalid identifier.');
  const rec = await Recovery.findById(req.params.id).select('+otp');
  if (!rec || ![String(rec.owner), String(rec.finder)].includes(String(req.user._id))) throw new AppError(404, 'Recovery not found.');
  return rec;
}
recoveries.get('/mine', asyncHandler(async (req, res) => {
  const rs = await Recovery.find({ $or: [{ owner: req.user._id }, { finder: req.user._id }] }).sort({ createdAt: -1 }).limit(50);
  const items = await Item.find({ _id: { $in: rs.flatMap((r) => [r.lostItem, r.foundItem]) } });
  const by = Object.fromEntries(items.map((i) => [String(i._id), i]));
  res.json({ recoveries: rs.map((r) => ({ id: r._id, status: r.status, role: String(r.owner) === String(req.user._id) ? 'owner' : 'finder', completedAt: r.completedAt, createdAt: r.createdAt, item: recoveryReport(r, 'found', by[String(r.foundItem)], req.user._id) })) });
}));
recoveries.get('/:id', asyncHandler(async (req, res) => {
  const rec = await loadRec(req);
  const role = String(rec.owner) === String(req.user._id) ? 'owner' : 'finder';
  const [lost, found] = await Promise.all([Item.findById(rec.lostItem), Item.findById(rec.foundItem)]);
  res.json({ recovery: { id: rec._id, status: rec.status, role, meetingSuggestions: rec.meetingSuggestions, completedAt: rec.completedAt, otpActive: Boolean(rec.otp?.hash && !rec.otp.usedAt && rec.otp.expiresAt > new Date()), otpExpiresAt: rec.otp?.expiresAt }, lost: recoveryReport(rec, 'lost', lost, req.user._id), found: recoveryReport(rec, 'found', found, req.user._id) });
}));
recoveries.post('/:id/otp', asyncHandler(async (req, res) => {
  const rec = await loadRec(req);
  if (String(rec.owner) !== String(req.user._id)) throw new AppError(403, 'Only the owner generates the handover code.');
  if (rec.status !== 'active') throw new AppError(409, 'This recovery is closed.');
  res.json(await issueRecoveryOtp(rec._id));
}));
recoveries.post('/:id/confirm', validate(z.object({ otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') }).strict()), asyncHandler(async (req, res) => {
  const rec = await loadRec(req);
  if (String(rec.finder) !== String(req.user._id)) throw new AppError(403, 'Only the finder confirms the handover.');
  if (rec.status !== 'active') throw new AppError(409, 'This recovery is already closed.');
  const chk = checkOtp(rec.otp, String(rec._id), req.body.otp);
  if (!chk.ok) {
    if (chk.reason === 'mismatch') await Recovery.updateOne({ _id: rec._id }, { $inc: { 'otp.attempts': 1 } });
    const msg = { not_issued: 'The owner has not generated a code yet.', already_used: 'This code was already used.', expired: 'This code expired. Ask the owner for a new one.', locked: 'Too many wrong attempts. Ask the owner for a new code.', mismatch: 'That code is not correct.' }[chk.reason];
    throw new AppError(chk.reason === 'mismatch' ? 400 : 410, msg, chk.reason);
  }
  // Atomic single-use: only one request can flip usedAt from null.
  const done = await Recovery.findOneAndUpdate({ _id: rec._id, status: 'active', 'otp.usedAt': null }, { $set: { 'otp.usedAt': new Date(), status: 'completed', completedAt: new Date() } }, { new: true });
  if (!done) throw new AppError(410, 'This code was already used.', 'already_used');
  await completeRecovery(done);
  res.json({ ok: true, status: 'completed' });
}));
async function convo(req) {
  const rec = await loadRec(req);
  return Conversation.findOne({ recovery: rec._id, participants: req.user._id });
}
recoveries.get('/:id/messages', asyncHandler(async (req, res) => {
  const c = await convo(req);
  if (!c) throw new AppError(404, 'Conversation not found.');
  const msgs = await Message.find({ conversation: c._id }).sort({ createdAt: 1 }).limit(200);
  const names = Object.fromEntries((await User.find({ _id: { $in: c.participants } })).map((u) => [String(u._id), u.name.split(' ')[0]]));
  res.json({ messages: msgs.map((m) => ({ id: m._id, mine: String(m.sender) === String(req.user._id), from: names[String(m.sender)], text: m.text, at: m.createdAt })) });
}));
recoveries.post('/:id/messages', validate(z.object({ text: z.string().trim().min(1).max(1000) }).strict()), asyncHandler(async (req, res) => {
  const c = await convo(req);
  if (!c) throw new AppError(404, 'Conversation not found.');
  const m = await Message.create({ conversation: c._id, sender: req.user._id, text: req.body.text });
  res.status(201).json({ message: { id: m._id, mine: true, text: m.text, at: m.createdAt } });
}));

// ---------- Agent activity ----------
agents.use(requireAuth);
agents.get('/runs', asyncHandler(async (req, res) => {
  const f = { user: req.user._id };
  if (req.query.itemId && idParam(String(req.query.itemId))) f.item = String(req.query.itemId);
  const runs = await AgentRun.find(f).sort({ createdAt: -1 }).limit(60);
  res.json({ runs: runs.map((r) => ({ id: r._id, agent: r.agent, item: r.item, status: r.status, attempts: r.attempts, decision: r.decision, error: r.error, startedAt: r.startedAt, finishedAt: r.finishedAt, events: r.events })) });
}));
export { config };
