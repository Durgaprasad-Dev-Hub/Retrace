import Item from '../models/Item.js';
import { runAgent } from './orchestrator.js';
import { visionAgent } from './visionAgent.js';
import { matchingAgent } from './matchingAgent.js';
import { notificationAgent } from './notificationAgent.js';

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
  for (const id of ids) await runAgent({ ...base, agent: 'notification', scope: id, fn: () => notificationAgent(id) });
  return { matches: ids.length };
}
