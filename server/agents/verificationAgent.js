import Match from '../models/Match.js';
import Item from '../models/Item.js';
import VerificationSession from '../models/VerificationSession.js';
import { buildQuestions, gradeAnswers, decide } from '../services/verificationLogic.js';
import { config } from '../config.js';
import { notify } from './notificationAgent.js';
import { startRecoveryFor } from './recoveryAgent.js';
import { pairIds, withReports } from '../services/reportTransactions.js';
import { AppError } from '../utils/errors.js';

export async function verificationStartAgent(matchId, claimantId) {
  const m = await Match.findById(matchId);
  if (!m) throw new AppError(404, 'This match is no longer available.', 'report_unavailable');
  const found = await Item.findById(m.foundItem).select('+private');
  if (!found) throw new AppError(404, 'This report is no longer available.', 'report_unavailable');
  const qs = await buildQuestions({ evidence: found.private?.evidence || [], details: found.private?.details || '', distinguishing: found.distinguishing, publicLabel: found.publicLabel, eventAt: found.eventAt });
  const reports = pairIds(m);
  const record = await withReports(reports, async (session) => {
    const [created] = await VerificationSession.create([{
      match: m._id, claimant: claimantId, finder: m.foundOwner, maxAttempts: config.limits.verificationAttempts,
      questions: qs.map(({ id, text }) => ({ id, text })), expected: qs.map(({ id, expected }) => ({ id, answer: expected })),
      status: qs.length ? 'pending' : 'needs_review',
    }], { session });
    await Match.updateOne({ _id: m._id }, { status: 'verifying' }, { session });
    await Item.updateMany({ _id: { $in: reports } }, { status: 'verifying' }, { session });
    return created;
  });
  await notify(m.foundOwner, { kind: 'verification', title: 'An owner is verifying a claim on your found item', body: 'No action needed unless the answers need your review.', link: `/verify/${record._id}`, dedupeKey: `verify-start:${record._id}` }, reports);
  return { decision: `Generated ${qs.length} ownership question(s) from private evidence`, output: { sessionId: String(record._id), questions: qs.length } };
}

/** Server-side evaluation. Returns only status and attempts left — never scores or expected answers. */
export async function evaluateSubmission(sessionId, answers) {
  const s = await VerificationSession.findById(sessionId).select('+expected +submitted');
  if (!s || !['pending'].includes(s.status)) return null;
  const match = await Match.findById(s.match);
  if (!match) return null;
  const reports = pairIds(match);
  const scores = await gradeAnswers(s.questions, s.expected, answers);
  const { overall, status } = decide(scores);
  s.attempts += 1;
  s.submitted = answers;
  s.scores = scores;
  s.overall = overall;
  if (status === 'verified') { s.status = 'verified'; s.decidedAt = new Date(); }
  else if (status === 'needs_review') s.status = 'needs_review';
  else if (s.attempts >= s.maxAttempts) { s.status = 'locked'; s.decidedAt = new Date(); }
  await withReports(reports, (session) => s.save({ session }));
  if (s.status === 'verified') await startRecoveryFor(s);
  if (s.status === 'needs_review') await notify(s.finder, { kind: 'verification', title: 'A claim needs your review', body: 'The answers were close but not conclusive. Please review.', link: `/verify/${s._id}`, dedupeKey: `verify-review:${s._id}` }, reports);
  return s;
}
