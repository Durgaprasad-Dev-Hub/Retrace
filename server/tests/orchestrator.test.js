import { describe, it, expect, vi, beforeEach } from 'vitest';

const store = new Map();
let seq = 0;
vi.mock('../models/AgentRun.js', () => ({
  default: {
    findOne: async ({ key }) => store.get(key) || null,
    create: async (doc) => {
      if (store.has(doc.key)) throw Object.assign(new Error('dup'), { code: 11000 });
      const d = { _id: ++seq, ...doc, events: [...(doc.events || [])] };
      store.set(doc.key, d);
      return d;
    },
    updateOne: async ({ _id }, u) => {
      const d = [...store.values()].find((x) => x._id === _id);
      if (!d) return;
      if (u.$set) Object.assign(d, u.$set);
      if (u.$inc) for (const [k, v] of Object.entries(u.$inc)) d[k] = (d[k] || 0) + v;
      if (u.$push?.events) d.events.push(u.$push.events);
    },
  },
}));
const { runAgent } = await import('../agents/orchestrator.js');

beforeEach(() => store.clear());

describe('agent orchestrator', () => {
  it('persists a successful run with decision and timestamps', async () => {
    const r = await runAgent({ agent: 'matching', scope: 'i1', fn: async () => ({ decision: 'ok', output: { n: 1 } }) });
    const d = store.get('matching:i1');
    expect(r.skipped).toBe(false);
    expect(d.status).toBe('succeeded');
    expect(d.decision).toBe('ok');
    expect(d.finishedAt).toBeInstanceOf(Date);
    expect(d.attempts).toBe(1);
  });
  it('is idempotent: a second trigger never re-executes the step', async () => {
    let calls = 0;
    const fn = async () => { calls++; return { decision: 'ok', output: { n: 1 } }; };
    await runAgent({ agent: 'notification', scope: 'm1', fn });
    const again = await runAgent({ agent: 'notification', scope: 'm1', fn });
    expect(calls).toBe(1);
    expect(again.skipped).toBe(true);
  });
  it('prevents parallel duplicate execution', async () => {
    let calls = 0;
    const fn = async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return { decision: 'ok' }; };
    await Promise.all([1, 2, 3].map(() => runAgent({ agent: 'vision', scope: 'p', fn })));
    expect(calls).toBe(1);
  });
  it('retries with backoff, records errors, and gives up after max attempts', async () => {
    let calls = 0;
    const r = await runAgent({ agent: 'vision', scope: 'f', maxAttempts: 3, backoffMs: 1, fn: async () => { calls++; throw new Error('boom'); } });
    const d = store.get('vision:f');
    expect(calls).toBe(3);
    expect(r.failed).toBe(true);
    expect(d.status).toBe('failed');
    expect(d.error).toBe('boom');
    expect(d.events.filter((e) => /failed/.test(e.message))).toHaveLength(3);
  });
  it('recovers after a transient failure', async () => {
    let calls = 0;
    await runAgent({ agent: 'matching', scope: 't', backoffMs: 1, fn: async () => { if (++calls < 2) throw new Error('flaky'); return { decision: 'ok' }; } });
    expect(store.get('matching:t').status).toBe('succeeded');
    expect(calls).toBe(2);
  });
});
