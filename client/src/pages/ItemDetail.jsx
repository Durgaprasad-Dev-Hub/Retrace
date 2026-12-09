import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PhotoPreview from '../components/PhotoPreview.jsx';
import CaseId from '../components/CaseId.jsx';
import DeleteReportButton from '../components/DeleteReportButton.jsx';
import MapView from '../components/MapView.jsx';
import Timeline from '../components/Timeline.jsx';
import { ScoreBadge } from '../components/ScoreMeter.jsx';
import { ErrorNote, Section, Skeletons, StatusTag } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { fmtDateTime } from '../lib/perf.js';
import { useToast } from '../context/ToastContext.jsx';

export default function ItemDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [d, setD] = useState(null);
  const [runs, setRuns] = useState([]);
  const [err, setErr] = useState(null);
  useEffect(() => {
    setD(null);
    api(`/items/${id}`).then((r) => { setD(r); if (r.item.mine) api(`/agents/runs?itemId=${id}`).then((x) => setRuns(x.runs)).catch(() => {}); }).catch(setErr);
  }, [id]);
  if (err) return <div className="max-w-3xl mx-auto px-5 py-16"><ErrorNote error={err} /><Link className="link-u" to="/discover">Back to discover</Link></div>;
  if (!d) return <div className="max-w-5xl mx-auto px-5 py-16"><Skeletons n={3} className="h-40" /></div>;
  const { item, matches } = d;
  const setStatus = async (status) => { try { await api(`/items/${id}/status`, { method: 'PATCH', body: { status } }); toast(status === 'closed' ? 'Report closed.' : 'Report reopened.'); const r = await api(`/items/${id}`); setD(r); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="page-shell split-page">
      <aside className="page-aside">
        <div className="flex flex-wrap gap-3 items-center mb-5"><CaseId value={item.caseNo} /><span className="label text-terra-deep">{item.type}</span><StatusTag status={item.status} /></div>
        <h1 className="page-title">{item.title}</h1>
        <dl className="mt-8 grid grid-cols-[minmax(5.5rem,1fr)_2fr] gap-x-4 gap-y-3 border-t border-line pt-5 text-sm">
          <dt className="label">When</dt><dd>{fmtDateTime(item.eventAt)}</dd>
          <dt className="label">Area</dt><dd>{item.location.label} <span className="opacity-60">(approximate)</span></dd>
          <dt className="label">Category</dt><dd className="capitalize">{item.category}</dd>
          {item.brand && <><dt className="label">Brand</dt><dd>{item.brand}</dd></>}
          {item.material && <><dt className="label">Material</dt><dd>{item.material}</dd></>}
          {item.colors?.length > 0 && <><dt className="label">Colours</dt><dd>{item.colors.join(', ')}</dd></>}
        </dl>
        {item.mine && <div className="mt-8 flex flex-wrap gap-3">
          {['open', 'closed'].includes(item.status) && <button className="btn-line" onClick={() => setStatus(item.status === 'open' ? 'closed' : 'open')}>{item.status === 'open' ? 'Close this report' : 'Reopen this report'}</button>}
          <DeleteReportButton item={item} onDeleted={() => navigate(`/dashboard?tab=${item.type}`, { replace: true })} />
        </div>}
        {!item.mine && item.type === 'found' && <Link className="btn-primary mt-8" to="/report?type=lost">Is this yours? Report your lost item</Link>}
        {!item.mine && item.type === 'lost' && <Link className="btn-primary mt-8" to="/report?type=found">Did you find this? Report it</Link>}
      </aside>
      <div className="page-content">
        <PhotoPreview key={item.id} item={item} />
        {item.description && <Section label="Description"><p className="max-w-prose">{item.description}</p>{item.distinguishing?.length > 0 && <ul className="mt-4 list-disc pl-5 text-sm">{item.distinguishing.map((x) => <li key={x}>{x}</li>)}</ul>}</Section>}
        <Section label="Approximate area"><MapView items={[item]} height={280} zoom={14} label={`Approximate area of ${item.title}`} /><p className="text-sm mt-2">{item.location.label}. Exact spots stay private to the reporter.</p></Section>
        {item.mine && (
          <>
            <Section label="Only visible to you">
              <p className="text-sm"><span className="label">Exact place</span> {item.exactLocation?.label || 'Not given'}</p>
            </Section>
            <Section label="Potential matches" title={matches.length ? 'Ranked by similarity' : 'No matches yet'}>
              {matches.length === 0 && <p className="text-sm max-w-prose">RETRACE searches again whenever a new opposite report arrives and will notify you. Nothing for you to do.</p>}
              {matches.map((m) => (
                <Link key={m.id} to={`/matches/${m.id}`} className="record-link grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 px-2 py-5 sm:gap-6">
                  <ScoreBadge score={m.score} />
                  <div><p className="font-serif text-2xl">{m.other.title}</p><p className="text-sm opacity-80">{m.other.caseNo} &middot; {m.other.location.label} &middot; {m.status}</p></div>
                </Link>
              ))}
            </Section>
            <Section label="Investigation timeline"><Timeline runs={runs} /></Section>
          </>
        )}
      </div>
    </div>
  );
}
