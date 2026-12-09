import Recovery from '../models/Recovery.js';
import Conversation from '../models/Conversation.js';
import Match from '../models/Match.js';
import Item from '../models/Item.js';
import { runAgent } from './orchestrator.js';
import { notify } from './notificationAgent.js';
import { issueOtp } from '../utils/otp.js';

export const meetingSuggestions = (label) => [
  `Lobby of the nearest police station${label ? ` to ${label}` : ''}`,
  'A staffed information desk in a shopping centre, during opening hours',
  'A busy café or public square in daylight, with other people present',
  'A staffed counter at a metro or railway station',
];

/** Recovery Agent: opens the secure channel, suggests public places. Idempotent per verification session. */
export async function startRecoveryFor(session) {
  const m = await Match.findById(session.match);
  const found = await Item.findById(m.foundItem);
  const r = await runAgent({
    agent: 'recovery', scope: String(session._id), item: m.lostItem, user: session.claimant,
    fn: async () => {
      const rec = await Recovery.create({ match: m._id, lostItem: m.lostItem, foundItem: m.foundItem, owner: session.claimant, finder: session.finder, meetingSuggestions: meetingSuggestions(found.publicLabel) });
      await Conversation.create({ recovery: rec._id, participants: [session.claimant, session.finder] });
      await Promise.all([Match.updateOne({ _id: m._id }, { status: 'verified' }), Item.updateMany({ _id: { $in: [m.lostItem, m.foundItem] } }, { status: 'recovering' })]);
      await notify(session.claimant, { kind: 'recovery', title: 'Ownership verified: arrange your handover', body: 'Chat privately and choose a public place to meet.', link: `/recovery/${rec._id}`, dedupeKey: `recovery:${rec._id}` });
      await notify(session.finder, { kind: 'recovery', title: 'Owner verified: arrange the handover', body: 'Ask the owner for their one-time code at the handover.', link: `/recovery/${rec._id}`, dedupeKey: `recovery:${rec._id}` });
      return { decision: 'Opened private channel and suggested public meeting places', output: { recoveryId: String(rec._id) } };
    },
  });
  return r;
}

/** Issue (or re-issue, invalidating the previous) single-use OTP. Plain code is returned once, never stored. */
export async function issueRecoveryOtp(recoveryId) {
  const { code, record } = issueOtp(String(recoveryId));
  await Recovery.updateOne({ _id: recoveryId, status: 'active' }, { $set: { otp: record } });
  return { code, expiresAt: record.expiresAt };
}

export async function completeRecovery(rec) {
  await Promise.all([
    Item.updateMany({ _id: { $in: [rec.lostItem, rec.foundItem] } }, { status: 'recovered' }),
    Match.updateOne({ _id: rec.match }, { status: 'recovered' }),
    notify(rec.owner, { kind: 'recovery', title: 'Recovered. Welcome back, item.', body: 'The handover was confirmed and both reports are closed.', link: `/recovery/${rec._id}`, dedupeKey: `done:${rec._id}` }),
    notify(rec.finder, { kind: 'recovery', title: 'Handover complete. Thank you.', body: 'You returned an item to its owner.', link: `/recovery/${rec._id}`, dedupeKey: `done:${rec._id}` }),
  ]);
}
