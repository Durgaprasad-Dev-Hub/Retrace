import Item from '../models/Item.js';
import Match from '../models/Match.js';
import { runAgent } from './orchestrator.js';
import { visionAgent } from './visionAgent.js';
import { matchingAgent } from './matchingAgent.js';
import { notificationAgent } from './notificationAgent.js';
import { pairIds } from '../services/reportTransactions.js';

/**
 * Report → Vision → Candidate retrieval + ranking → Notification.
 * Awaited inside the request (Cloud Run only guarantees CPU while a request is open);
 * every step is persisted and idempotent, so a repeat or retry resumes instead of duplicating.
 */
export async function runReportPipeline(itemId) {
  const item = await Item.findById(itemId);
  if (!item) return null;
  const base = { item: item._id, user: item.owner };
  await runAgent({ ...base, agent: 'vision', scope: String(item._id), fn: (log) => visionAgent(item, log) });
  const m = await runAgent({ ...base, agent: 'matching', scope: String(item._id), fn: (log) => matchingAgent(item._id, log) });
  const ids = m.output?.matchIds || [];
  let matches = 0;
  for (const id of ids) {
    const match = await Match.findById(id);
    if (!match) continue;
    await runAgent({ ...base, reports: pairIds(match), agent: 'notification', scope: id, fn: () => notificationAgent(id) });
    matches += 1;
  }
  return { matches };
}
