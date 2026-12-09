import { motion } from 'framer-motion';
import { editorialEase, useLite } from '../lib/perf.js';
import CountUp from './CountUp.jsx';

const LABELS = { image: 'Appearance', description: 'Description', location: 'Location', temporal: 'Timing' };
const WEIGHTS = { image: 40, description: 30, location: 20, temporal: 10 };

function Bar({ k, value, used }) {
  const lite = useLite();
  const pct = typeof value === 'number' ? Math.round(value * 100) : null;
  return (
    <div className="py-3 rule">
      <div className="flex flex-wrap justify-between items-baseline gap-x-4 gap-y-1 text-sm">
        <span className="label">{LABELS[k]} <span className="font-normal normal-case tracking-normal opacity-70">(weight {WEIGHTS[k]}%{used ? `, applied ${Math.round(used * 100)}%` : ''})</span></span>
        <span className="font-bold tabular-nums">{pct === null ? 'Not available' : pct}</span>
      </div>
      <div className="h-2 bg-surface mt-3" role="meter" aria-label={LABELS[k]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? 0}>
        {pct !== null && <motion.div className="h-full origin-left bg-terra" initial={lite ? false : { scaleX: 0 }} animate={{ scaleX: pct / 100 }} transition={{ duration: lite ? 0 : .52, ease: editorialEase }} />}
      </div>
    </div>
  );
}

export function ScoreBadge({ score }) {
  return <span className="font-serif text-[clamp(2.375rem,4vw,3.75rem)] leading-none tabular-nums" title="Similarity ranking out of 100"><CountUp value={Math.round(score * 100)} /><span className="text-sm font-sans ml-1 muted">/100</span></span>;
}

export default function ScoreMeter({ match }) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div><p className="label">Similarity ranking</p><ScoreBadge score={match.score} /></div>
        <p className="text-xs max-w-[12rem] text-right opacity-70">A ranking of how alike the reports are. Not the chance that it is yours.</p>
      </div>
      {Object.keys(LABELS).map((k) => <Bar key={k} k={k} value={match.breakdown?.[k]} used={match.weightsUsed?.[k]} />)}
    </div>
  );
}
