import { fmtDateTime } from '../lib/perf.js';
import { Check } from 'lucide-react';
import Reveal from './Reveal.jsx';
import { RelativeTime } from './ui.jsx';

const NAMES = { vision: 'Vision agent', matching: 'Matching agent', verification: 'Verification agent', notification: 'Notification agent', recovery: 'Recovery agent' };
const STATE = { succeeded: 'Done', running: 'Working', failed: 'Failed', skipped: 'Skipped' };

/** AI investigation timeline: persisted agent runs, oldest first. */
export default function Timeline({ runs }) {
  if (!runs?.length) return <p className="text-sm opacity-70">No agent activity yet.</p>;
  const sorted = [...runs].sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));
  return (
    <ol className="border-l border-ink ml-2" aria-label="Investigation timeline">
      {sorted.map((r, index) => (
        <Reveal as="li" i={index} key={r.id} className="pl-6 pb-6 relative">
          <span className={`absolute -left-[5px] top-1.5 w-[9px] h-[9px] ${r.status === 'failed' ? 'bg-ink' : 'bg-terra'} ${r.status === 'running' ? 'timeline-running' : ''}`} aria-hidden="true" />
          <p className="label">{NAMES[r.agent]} &middot; {STATE[r.status]}{r.attempts > 1 ? ` (attempt ${r.attempts})` : ''}</p>
          <p className="mt-1">{r.decision || r.error || 'In progress'} {r.status === 'succeeded' && <Check size={15} strokeWidth={1.6} className="inline-block text-terra-deep" aria-hidden="true" />}</p>
          {r.startedAt && <p className="text-xs muted mt-1">{fmtDateTime(r.startedAt)} &middot; <RelativeTime date={r.startedAt} /></p>}
        </Reveal>
      ))}
    </ol>
  );
}
