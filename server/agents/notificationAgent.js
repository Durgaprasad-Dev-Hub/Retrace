import Match from '../models/Match.js';
import Item from '../models/Item.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { sendEmail } from '../services/mailer.js';
import { pairIds, withReports } from '../services/reportTransactions.js';

/** Create a notification once per (user, dedupeKey); duplicates are silently ignored via a unique index. */
export async function notify(userId, { kind, title, body, link, dedupeKey }, reports) {
  const notice = { user: userId, kind, title, body, link, dedupeKey };
  try {
    if (reports) await withReports(reports, (session) => Notification.create([notice], { session }));
    else await Notification.create(notice);
  } catch (e) {
    if (e?.code === 11000 || e?.code === 'report_unavailable') return false;
    throw e;
  }
  const user = await User.findById(userId);
  if (user?.emailAlerts) await sendEmail({ to: user.email, subject: `RETRACE: ${title}`, text: `${body}\n\nSign in to view details.` });
  return true;
}

export async function notificationAgent(matchId) {
  const m = await Match.findById(matchId);
  if (!m) return { decision: 'Match no longer exists', output: { sent: 0 } };
  const [lost, found] = await Promise.all([Item.findById(m.lostItem), Item.findById(m.foundItem)]);
  if (!lost || !found) return { decision: 'A report no longer exists', output: { sent: 0 } };
  const reports = pairIds(m);
  const pct = Math.round(m.score * 100);
  const a = await notify(m.lostOwner, { kind: 'match', title: `Possible match for your lost ${lost.title}`, body: `A found report (${found.caseNo}) ranks ${pct}/100 for similarity. Review it and verify ownership.`, link: `/matches/${m._id}`, dedupeKey: `match:${m._id}` }, reports);
  const b = await notify(m.foundOwner, { kind: 'match', title: `Your found ${found.title} may have an owner`, body: `A lost report (${lost.caseNo}) ranks ${pct}/100 for similarity. The owner must verify before any handover.`, link: `/matches/${m._id}`, dedupeKey: `match:${m._id}` }, reports);
  return { decision: `Notified ${Number(a) + Number(b)} user(s); duplicates suppressed`, output: { sent: Number(a) + Number(b) } };
}
