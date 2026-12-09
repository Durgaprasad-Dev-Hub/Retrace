import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAnimate } from 'framer-motion';
import ItemRow from '../components/ItemRow.jsx';
import DeleteReportButton from '../components/DeleteReportButton.jsx';
import Timeline from '../components/Timeline.jsx';
import CountUp from '../components/CountUp.jsx';
import Reveal from '../components/Reveal.jsx';
import { ScoreBadge } from '../components/ScoreMeter.jsx';
import { Empty, ErrorNote, RelativeTime, Skeletons, StatusTag } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { editorialEase, fmtDate, useLite } from '../lib/perf.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const TABS = [['lost', 'My lost items'], ['found', 'My found items'], ['matches', 'Potential matches'], ['verification', 'Verification requests'], ['notifications', 'Notifications'], ['recoveries', 'Recovery history'], ['activity', 'AI activity'], ['profile', 'Profile settings']];

function useData(path, deps = []) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [n, setN] = useState(0);
  useEffect(() => { setD(null); setErr(null); api(path).then(setD).catch(setErr); }, [path, n, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return [d, err, () => setN((x) => x + 1), setD];
}
const Wrap = ({ d, err, children }) => (err ? <ErrorNote error={err} /> : !d ? <Skeletons /> : children);

function Items({ type }) {
  const [d, err, , setData] = useData('/items/mine');
  const list = d?.items.filter((i) => i.type === type);
  const remove = (id) => setData((current) => current && { ...current, items: current.items.filter((item) => item.id !== id) });
  return <Wrap d={d} err={err}>{list?.length ? <>
    <p className="label muted mb-3"><CountUp value={list.length} /> {list.length === 1 ? 'report' : 'reports'}</p>
    {list.map((i, index) => <ItemRow key={i.id} item={i} index={index}><DeleteReportButton item={i} onDeleted={remove} className="mt-3" /></ItemRow>)}
  </> : <Empty title={`No ${type} reports`} action={<Link className="btn-primary" to={`/report?type=${type}`}>Report a {type} item</Link>}>Your {type} reports will be listed here with their status.</Empty>}</Wrap>;
}
function Matches() {
  const [d, err] = useData('/matches/mine');
  return <Wrap d={d} err={err}>{d?.matches.length ? d.matches.map((m) => (
    <Link key={m.id} to={`/matches/${m.id}`} className="record-link grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 px-2 py-5 sm:gap-6">
      <ScoreBadge score={m.score} />
      <div><p className="font-serif text-2xl">{m.lost.title} <span className="opacity-50">and</span> {m.found.title}</p><p className="text-sm mt-1 opacity-80"><StatusTag status={m.status} /> <span className="ml-2">You are the {m.role}.</span></p></div>
    </Link>)) : <Empty title="No matches yet">When a report resembles one of yours, it appears here, ranked and explained.</Empty>}</Wrap>;
}
function Verification() {
  const [d, err] = useData('/verification/mine');
  const L = { pending: 'Waiting for answers', verified: 'Verified', needs_review: 'Needs finder review', rejected: 'Rejected', locked: 'Locked' };
  return <Wrap d={d} err={err}>{d?.sessions.length ? d.sessions.map((s) => (
    <Link key={s.id} to={`/verify/${s.id}`} className="record-link block px-2 py-5"><p className="label text-terra-deep">{s.role === 'claimant' ? 'Your claim' : 'Claim on your found item'}</p><p className="font-serif text-2xl mt-1">{L[s.status]}</p></Link>)) : <Empty title="No verification requests">Verification starts when an owner claims a match.</Empty>}</Wrap>;
}
function Notifications() {
  const [d, err, reload] = useData('/notifications');
  const toast = useToast();
  const readAll = async () => { await api('/notifications/read-all', { method: 'POST' }).catch((e) => toast(e.message, 'error')); reload(); };
  return <Wrap d={d} err={err}>{d?.notifications.length ? <>
    <button className="link-u text-sm mb-4" onClick={readAll} disabled={!d.unread}>Mark all as read (<CountUp value={d.unread} />)</button>
    <ul>{d.notifications.map((n, index) => (
      <Reveal as="li" i={index} key={n.id} className="record-link notification-row px-2 py-5" data-unread={!n.read || undefined}><Link to={n.link || '#'} onClick={() => api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {})} className="block">
        <p className="label flex flex-wrap gap-x-2 gap-y-1">{n.kind} <span className="normal-case font-medium tracking-normal muted"><RelativeTime date={n.createdAt} /></span> {!n.read && <span className="text-terra-deep">&middot; New</span>}</p><p className={`font-serif text-2xl mt-1 ${n.read ? 'opacity-70' : ''}`}>{n.title}</p><p className="text-sm mt-1">{n.body}</p></Link></Reveal>))}</ul></> : <Empty title="All quiet">Match alerts and handover updates will appear here.</Empty>}</Wrap>;
}
function Recoveries() {
  const [d, err] = useData('/recoveries/mine');
  return <Wrap d={d} err={err}>{d?.recoveries.length ? d.recoveries.map((r) => (
    <Link key={r.id} to={`/recovery/${r.id}`} className="record-link block px-2 py-5"><p className="label">{r.item.caseNo} &middot; {r.role} &middot; {r.status}</p><p className="font-serif text-2xl mt-1">{r.item.title}</p><p className="text-sm opacity-70 mt-1">{r.completedAt ? `Recovered ${fmtDate(r.completedAt)}` : `Started ${fmtDate(r.createdAt)}`}</p></Link>)) : <Empty title="No recoveries yet">Verified matches turn into recoveries here.</Empty>}</Wrap>;
}
function Activity() {
  const [d, err] = useData('/agents/runs');
  return <Wrap d={d} err={err}><Timeline runs={d?.runs} /></Wrap>;
}
function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ name: user.name, phone: user.phone || '', emailAlerts: user.emailAlerts });
  const save = async (e) => { e.preventDefault(); try { const r = await api('/auth/me', { method: 'PATCH', body: f }); setUser(r.user); toast('Profile saved.'); } catch (x) { toast(x.message, 'error'); } };
  return (
    <form onSubmit={save} className="max-w-md space-y-5">
      <label className="block"><span className="label">Name</span><input className="field mt-1" value={f.name} minLength={2} required onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="block"><span className="label">Email</span><input className="field mt-1 opacity-60" value={user.email} disabled /></label>
      <label className="block"><span className="label">Phone</span><input className="field mt-1" value={f.phone} maxLength={20} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      <label className="flex gap-3 items-start"><input type="checkbox" className="mt-1.5 accent-terra w-4 h-4" checked={f.emailAlerts} onChange={(e) => setF({ ...f, emailAlerts: e.target.checked })} /><span>Email me about matches and handover steps. Emails never contain private details.</span></label>
      <button className="btn-primary">Save changes</button>
    </form>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'lost';
  const lite = useLite();
  const [panelScope, animatePanel] = useAnimate();
  useEffect(() => {
    const animation = animatePanel(panelScope.current, { opacity: lite ? [1, 1] : [.72, 1], y: lite ? [0, 0] : [5, 0] }, { duration: lite ? 0 : .28, ease: editorialEase });
    return () => animation.stop();
  }, [animatePanel, lite, panelScope, tab]);
  const panel = { lost: <Items type="lost" />, found: <Items type="found" />, matches: <Matches />, verification: <Verification />, notifications: <Notifications />, recoveries: <Recoveries />, activity: <Activity />, profile: <Profile /> }[tab];
  return (
    <div className="page-shell split-page">
      <aside className="page-aside">
        <p className="label text-terra-deep">Dashboard</p>
        <h1 className="page-title mt-3">Hello, <i>{user.name.split(' ')[0]}</i>.</h1>
        <nav aria-label="Dashboard sections" className="mt-8 flex lg:flex-col gap-x-5 overflow-x-auto lg:overflow-visible border-t border-line">
          {TABS.map(([k, l]) => <button key={k} onClick={() => setSp({ tab: k })} aria-current={tab === k ? 'page' : undefined} className={`min-h-11 whitespace-nowrap border-b lg:border-line py-3 text-left text-sm transition-colors hover:text-terra-deep ${tab === k ? 'border-terra-deep lg:border-terra-deep font-bold text-terra-deep' : 'border-transparent'}`}>{l}</button>)}
        </nav>
        <div className="mt-8 flex gap-3 flex-wrap"><Link className="btn-primary" to="/report?type=lost">I Lost Something</Link><Link className="btn-line" to="/report?type=found">I Found Something</Link></div>
      </aside>
      <section ref={panelScope} className="page-content" aria-live="polite"><h2 className="section-title mb-8">{TABS.find(([k]) => k === tab)[1]}</h2>{panel}</section>
    </div>
  );
}
