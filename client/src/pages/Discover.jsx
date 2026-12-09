import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { List, Map as MapIcon } from 'lucide-react';
import ItemRow from '../components/ItemRow.jsx';
import MapView from '../components/MapView.jsx';
import { Empty, ErrorNote, Skeletons } from '../components/ui.jsx';
import { api } from '../lib/api.js';

const CATS = ['phone', 'wallet', 'keys', 'bag', 'watch', 'jewelry', 'laptop', 'headphones', 'clothing', 'documents', 'umbrella', 'glasses', 'other'];

export default function Discover() {
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [view, setView] = useState('list');
  const [geo, setGeo] = useState(null);
  const p = Object.fromEntries(sp);
  const set = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); n.delete('page'); setSp(n, { replace: true }); };
  const qs = new URLSearchParams(sp);
  if (geo) { qs.set('lat', geo.lat); qs.set('lng', geo.lng); }
  const key = qs.toString();
  useEffect(() => {
    setData(null);
    api(`/items?${key}&limit=${view === 'map' ? 50 : 12}`).then(setData).catch(setErr);
  }, [key, view]);
  const select = useCallback((it) => nav(`/items/${it.id}`), [nav]);
  const near = () => navigator.geolocation?.getCurrentPosition((x) => { setGeo({ lat: x.coords.latitude, lng: x.coords.longitude }); const n = new URLSearchParams(sp); if (!n.get('radiusKm')) n.set('radiusKm', '10'); setSp(n, { replace: true }); });
  const page = Number(p.page || 1);
  return (
    <div className="page-shell split-page">
      <aside className="page-aside">
        <h1 className="page-title">Discover <i>reports</i></h1>
        <form className="mt-8 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-4 lg:max-w-lg" role="search" aria-label="Filter reports" onSubmit={(e) => e.preventDefault()}>
          <label className="col-span-2"><span className="label">Search</span><input className="field mt-1" type="search" defaultValue={p.q || ''} onChange={(e) => set('q', e.target.value)} placeholder="black wallet, Titan watch" /></label>
          <label><span className="label">Type</span><select className="field mt-1" value={p.type || ''} onChange={(e) => set('type', e.target.value)}><option value="">All</option><option value="lost">Lost</option><option value="found">Found</option></select></label>
          <label><span className="label">Status</span><select className="field mt-1" value={p.status || ''} onChange={(e) => set('status', e.target.value)}><option value="">Active</option><option value="open">Open</option><option value="matched">Matched</option><option value="recovered">Recovered</option></select></label>
          <label className="col-span-2"><span className="label">Category</span><select className="field mt-1" value={p.category || ''} onChange={(e) => set('category', e.target.value)}><option value="">Any</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label><span className="label">From</span><input className="field mt-1" type="date" value={p.from || ''} onChange={(e) => set('from', e.target.value)} /></label>
          <label><span className="label">To</span><input className="field mt-1" type="date" value={p.to || ''} onChange={(e) => set('to', e.target.value)} /></label>
          <label><span className="label">Within (km)</span><select className="field mt-1" value={p.radiusKm || ''} disabled={!geo} onChange={(e) => set('radiusKm', e.target.value)}>{['2', '5', '10', '25', '50'].map((r) => <option key={r}>{r}</option>)}</select></label>
          <button type="button" className="btn-line self-end" onClick={near}>Near me</button>
        </form>
        {Object.keys(p).length > 0 && <button className="link-u text-sm mt-5" onClick={() => { setSp({}); setGeo(null); }}>Clear all filters</button>}
      </aside>
      <section className="page-content" aria-live="polite">
        <div className="flex flex-wrap justify-between items-center gap-3 border-b border-line pb-4 mb-6">
          <p className="label">{data ? `${data.total} report${data.total === 1 ? '' : 's'}` : 'Searching'}</p>
          <div className="segmented" role="group" aria-label="View">
            {[['list', List, 'List'], ['map', MapIcon, 'Map']].map(([v, Ic, l]) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={`px-4 text-sm font-semibold flex gap-2 items-center ${view === v ? 'bg-ink text-alabaster' : ''}`}><Ic size={16} aria-hidden="true" />{l}</button>
            ))}
          </div>
        </div>
        <ErrorNote error={err} />
        {!data && !err && <Skeletons />}
        {data && view === 'map' && <><MapView items={data.items} onSelect={select} height={520} /><p className="text-xs mt-2 opacity-70">Pins show approximate areas (about 1 km), never exact spots. Switch to List for the same reports as text.</p></>}
        {data && view === 'list' && (data.items.length ? <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2">{data.items.map((it, index) => <ItemRow key={it.id} item={it} index={index} layout="grid" />)}</div> : <Empty title="No reports match">Try removing a filter, widening the dates, or report the item yourself so RETRACE can watch for matches.</Empty>)}
        {data?.pages > 1 && view === 'list' && (
          <nav className="flex flex-wrap justify-between items-center gap-3 mt-8" aria-label="Pagination">
            <button className="btn-line" disabled={page <= 1} onClick={() => { const n = new URLSearchParams(sp); n.set('page', page - 1); setSp(n); }}>Previous</button>
            <span className="label self-center">Page {page} of {data.pages}</span>
            <button className="btn-line" disabled={page >= data.pages} onClick={() => { const n = new URLSearchParams(sp); n.set('page', page + 1); setSp(n); }}>Next</button>
          </nav>
        )}
      </section>
    </div>
  );
}
