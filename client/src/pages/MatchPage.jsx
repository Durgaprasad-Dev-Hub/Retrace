import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { ReportPhoto } from '../components/ItemRow.jsx';
import ScoreMeter from '../components/ScoreMeter.jsx';
import { BusyMark, ErrorNote, Skeletons, StatusTag } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { editorialEase, fmtDateTime, useLite } from '../lib/perf.js';
import { useToast } from '../context/ToastContext.jsx';

function Side({ item, role }) {
  return (
    <article className="min-w-0 border-b border-line">
      <div className="photo-frame photo-hover aspect-[4/3]"><ReportPhoto item={item} alt={item.title} /></div>
      <div className="py-5 sm:py-6">
        <p className="label text-terra-deep">{role} report &middot; {item.caseNo}</p>
        <h2 className="font-serif text-3xl mt-2">{item.title}</h2>
        <dl className="mt-4 text-sm grid grid-cols-[90px_1fr] gap-y-2">
          <dt className="label">When</dt><dd>{fmtDateTime(item.eventAt)}</dd><dt className="label">Area</dt><dd>{item.location.label}</dd>
          <dt className="label">Colours</dt><dd>{item.colors?.join(', ') || '-'}</dd><dt className="label">Brand</dt><dd>{item.brand || '-'}</dd>
        </dl>
        {item.description && <p className="text-sm mt-4">{item.description}</p>}
      </div>
    </article>
  );
}

function MatchExplanation({ reasons }) {
  const [open, setOpen] = useState(true);
  const lite = useLite();
  if (!reasons?.length) return null;
  return (
    <div className="mt-6 rule">
      <button type="button" className="inline-flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold" aria-expanded={open} aria-controls="match-explanation" onClick={() => setOpen(!open)}>
        Match explanation <ChevronDown size={17} strokeWidth={1.5} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div id="match-explanation">
        <AnimatePresence initial={false}>
          {open && <motion.div className="overflow-hidden" initial={lite ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: lite ? 0 : .28, ease: editorialEase }}>
            <ul className="space-y-2 text-sm list-disc pl-5 pb-3">{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          </motion.div>}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function MatchPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/matches/${id}`).then(setD).catch(setErr); }, [id]);
  if (err) return <div className="max-w-3xl mx-auto px-5 py-16"><ErrorNote error={err} /></div>;
  if (!d) return <div className="max-w-5xl mx-auto px-5 py-16"><Skeletons /></div>;
  const { match, lost, found } = d;
  const start = async () => {
    setBusy(true);
    try { const r = await api('/verification', { method: 'POST', body: { matchId: id } }); nav(`/verify/${r.session.id}`); } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  const dismiss = async () => { try { await api(`/matches/${id}/dismiss`, { method: 'POST' }); toast('Match dismissed.'); nav('/dashboard?tab=matches'); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="page-shell page-gutter py-[var(--page-space)]">
      <p className="label text-terra-deep">Match comparison &middot; <StatusTag status={match.status} /></p>
      <h1 className="page-title mt-4 max-w-5xl">Do these two reports <i>describe the same item?</i></h1>
      <div className="grid sm:grid-cols-2 gap-6 xl:gap-10 mt-10"><Side item={lost} role="Lost" /><Side item={found} role="Found" /></div>
      <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-10 mt-12">
        <section aria-labelledby="why"><h2 id="why" className="section-title mb-6">Why they were matched</h2><ScoreMeter match={match} />
          <MatchExplanation reasons={match.explanation} /></section>
        <section className="surface-panel self-start">
          <h2 className="font-serif text-3xl">Next step</h2>
          {match.recoveryId ? <><p className="mt-3 text-sm">Ownership is verified.</p><Link className="btn-primary mt-5" to={`/recovery/${match.recoveryId}`}>Open recovery</Link></>
            : match.verificationId ? <Link className="btn-primary mt-5" to={`/verify/${match.verificationId}`}>Open verification</Link>
            : match.role === 'owner' ? <>
                <p className="mt-3 text-sm">Answer a few questions built from details only the finder wrote down. Looking alike is not enough: ownership is confirmed by your answers.</p>
                <button className="btn-primary mt-5 w-full" onClick={start} disabled={busy} aria-busy={busy}>{busy && <BusyMark />}{busy ? 'Preparing questions' : 'This is mine. Verify'}</button>
                <button className="btn-line mt-3 w-full" onClick={dismiss}>Not mine</button></>
            : <p className="mt-3 text-sm">The owner of the lost report has been notified and must pass verification before any handover. You will be told when to act.</p>}
        </section>
      </div>
    </div>
  );
}
