import { FolderSearch, LoaderCircle } from 'lucide-react';
import { fmtDateTime, fmtRelative } from '../lib/perf.js';

export const Skeleton = ({ className = 'h-24' }) => <div className={`skeleton ${className}`} aria-hidden="true" />;
export const Skeletons = ({ n = 3, className = 'h-28' }) => (
  <div className="space-y-4" role="status" aria-label="Loading"><span className="sr-only">Loading</span>{Array.from({ length: n }, (_, i) => <Skeleton key={i} className={className} />)}</div>
);

export function Empty({ title, children, action }) {
  return (
    <div className="surface-panel text-left">
      <FolderSearch size={22} strokeWidth={1.5} className="mb-3 text-terra-deep" aria-hidden="true" />
      <h3 className="text-3xl">{title}</h3>
      <p className="mt-3 max-w-md muted">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function BusyMark() {
  return <LoaderCircle size={16} strokeWidth={1.6} className="busy-mark shrink-0" aria-hidden="true" />;
}

export function RelativeTime({ date, className = '' }) {
  const relative = fmtRelative(date);
  return relative && <time dateTime={date} title={fmtDateTime(date)} className={className}>{relative}</time>;
}

const TONE = { open: 'border-ink', matched: 'border-terra text-terra-deep', verifying: 'border-terra text-terra-deep', recovering: 'border-terra text-terra-deep', recovered: 'bg-ink text-alabaster border-ink', closed: 'opacity-60 border-line' };
export const StatusTag = ({ status }) => <span key={status} className={`status-tag label border px-2 py-1 inline-block ${TONE[status] || 'border-ink'}`}>{status}</span>;

export function Section({ label, title, children, className = '' }) {
  return (
    <section className={`py-10 rule ${className}`}>
      {label && <p className="label text-terra-deep mb-3">{label}</p>}
      {title && <h2 className="font-serif text-3xl sm:text-4xl mb-6">{title}</h2>}
      {children}
    </section>
  );
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return <p key={error.message || String(error)} role="alert" className="error-note border-l-2 border-terra bg-surface text-terra-deep px-4 py-3 text-sm my-4">{error.message || String(error)}</p>;
}
