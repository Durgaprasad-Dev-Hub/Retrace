import AgentRun from '../models/AgentRun.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STALE_MS = 2 * 60 * 1000;

/**
 * Runs one agent step with persistent state, idempotency, retries and error capture.
 * `key` = `${agent}:${scope}` is unique in MongoDB, so a duplicate trigger (double submit,
 * retried request, parallel Cloud Run instance) can never execute the same step twice.
 * fn(log) -> { decision, output }
 */
export async function runAgent({ agent, scope, item, user, fn, maxAttempts = 3, backoffMs = 250 }) {
  const key = `${agent}:${scope}`;
  let run = await AgentRun.findOne({ key });
  if (run) {
    const stale = run.status === 'running' && Date.now() - new Date(run.startedAt).getTime() > STALE_MS;
    const retryable = run.status === 'failed' && run.attempts < maxAttempts;
    if (!stale && !retryable) return { skipped: true, run, output: run.output };
    await AgentRun.updateOne({ _id: run._id }, { $set: { status: 'running', startedAt: new Date() }, $push: { events: { at: new Date(), message: stale ? 'Recovered stale run' : 'Retrying after failure' } } });
  } else {
    try {
      run = await AgentRun.create({ key, agent, item, user, status: 'running', attempts: 0, startedAt: new Date(), events: [{ at: new Date(), message: 'Agent started' }] });
    } catch (e) {
      if (e?.code === 11000) return { skipped: true, run: null, output: null }; // lost the race
      throw e;
    }
  }

  const log = (message) => AgentRun.updateOne({ _id: run._id }, { $push: { events: { at: new Date(), message: String(message).slice(0, 300) } } }).catch(() => {});
  let lastError;
  const used = run.attempts || 0;
  for (let i = used; i < maxAttempts; i++) {
    await AgentRun.updateOne({ _id: run._id }, { $inc: { attempts: 1 } });
    try {
      const { decision, output } = await fn(log);
      await AgentRun.updateOne({ _id: run._id }, { $set: { status: 'succeeded', finishedAt: new Date(), decision, output, error: null } });
      return { skipped: false, output, decision, runId: run._id };
    } catch (e) {
      lastError = e;
      await log(`Attempt ${i + 1} failed: ${e.message}`);
      if (i + 1 < maxAttempts) await sleep(backoffMs * 2 ** i);
    }
  }
  await AgentRun.updateOne({ _id: run._id }, { $set: { status: 'failed', finishedAt: new Date(), error: String(lastError?.message).slice(0, 300) } });
  return { skipped: false, failed: true, error: lastError };
}
