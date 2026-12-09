import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BusyMark, ErrorNote, Skeletons } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { editorialEase, fmtDateTime, useLite } from '../lib/perf.js';
import { useToast } from '../context/ToastContext.jsx';

function Celebrate() {
  const lite = useLite();
  return (
    <motion.div initial={lite ? false : { scale: .94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: lite ? 0 : .32, ease: editorialEase }} className="mt-7 grid h-14 w-14 place-items-center border border-terra-deep text-terra-deep" aria-hidden="true">
      <svg viewBox="0 0 36 36" width="32" height="32">
        <motion.path d="M7 18l7 7L29 11" fill="none" stroke="currentColor" strokeWidth="2" initial={lite ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: lite ? 0 : .6, ease: editorialEase }} />
      </svg>
    </motion.div>
  );
}

export default function RecoveryPage() {
  const { id } = useParams();
  const toast = useToast();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [code, setCode] = useState(null);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const messageLog = useRef(null);
  const load = useCallback(() => api(`/recoveries/${id}`).then(setD).catch(setErr), [id]);
  const loadMsgs = useCallback(() => api(`/recoveries/${id}/messages`).then((r) => setMsgs(r.messages)).catch(() => {}), [id]);
  useEffect(() => { load(); loadMsgs(); const t = setInterval(loadMsgs, 5000); return () => clearInterval(t); }, [load, loadMsgs]);
  const recoveryId = d?.recovery.id;
  useEffect(() => {
    const log = messageLog.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [msgs.length, recoveryId]);
  if (err) return <div className="max-w-3xl mx-auto px-5 py-16"><ErrorNote error={err} /></div>;
  if (!d) return <div className="max-w-5xl mx-auto px-5 py-16"><Skeletons /></div>;
  const { recovery: r, found } = d;
  const send = async (e) => { e.preventDefault(); if (!text.trim()) return; try { await api(`/recoveries/${id}/messages`, { method: 'POST', body: { text } }); setText(''); loadMsgs(); } catch (x) { toast(x.message, 'error'); } };
  const gen = async () => { try { const c = await api(`/recoveries/${id}/otp`, { method: 'POST' }); setCode(c); load(); } catch (x) { toast(x.message, 'error'); } };
  const confirm = async (e) => { e.preventDefault(); setBusy(true); try { await api(`/recoveries/${id}/confirm`, { method: 'POST', body: { otp } }); toast('Handover confirmed.'); load(); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  const done = r.status === 'completed';
  return (
    <div className="page-shell split-page">
      <aside className="page-aside">
        <p className="label text-terra-deep">Recovery &middot; {found.caseNo}</p>
        <h1 className="page-title mt-3">{done ? <>Back where it <i>belongs</i>.</> : <>Arrange the <i>handover</i></>}</h1>
        {done && <><Celebrate /><p className="mt-4">Completed {fmtDateTime(r.completedAt)}. Both reports are now closed as recovered.</p><Link className="btn-ink mt-6" to="/dashboard?tab=recoveries">Recovery history</Link></>}
        {!done && (
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Suggested public places</h2>
            <ul className="mt-3 space-y-2 text-sm list-disc pl-5">{r.meetingSuggestions.map((m) => <li key={m}>{m}</li>)}</ul>
            <p className="text-xs mt-3 opacity-70">Meet in daylight, bring a friend if you can, and never share the code before you have your item.</p>
          </section>
        )}
      </aside>
      <div className="page-content">
        {!done && (
          <section className="surface-panel mb-10">
            <h2 className="font-serif text-3xl">Single-use handover code</h2>
            {r.role === 'owner' ? (
              <>
                <p className="text-sm mt-2">Generate a code when you are meeting. Show it to the finder only once the item is in your hands. It expires in 30 minutes and works once.</p>
                {code ? <p className="font-serif leading-none text-[clamp(2rem,7vw,3.75rem)] tracking-[0.14em] mt-5 tabular-nums" aria-live="polite" aria-label={`Your code is ${code.code.split('').join(' ')}`}>{code.code}</p> : null}
                {(code || r.otpActive) && <p className="text-xs mt-2">Expires {fmtDateTime(code?.expiresAt || r.otpExpiresAt)}. Generating a new code cancels the old one.</p>}
                <button className="btn-primary mt-5" onClick={gen}>{code || r.otpActive ? 'Generate a new code' : 'Generate code'}</button>
              </>
            ) : (
              <form onSubmit={confirm}>
                <p className="text-sm mt-2">Ask the owner for their 6-digit code and enter it here after handing over the item.</p>
                <label className="block mt-5"><span className="label">Code from the owner</span><input className="field mt-1 max-w-xs text-2xl tracking-[0.3em] tabular-nums" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} /></label>
                <button className="btn-primary mt-5" disabled={busy || otp.length !== 6} aria-busy={busy}>{busy && <BusyMark />}Confirm handover</button>
              </form>
            )}
          </section>
        )}
        <section aria-labelledby="chat">
          <h2 id="chat" className="section-title mb-5">Private conversation</h2>
          <div ref={messageLog} className="border border-line bg-surface h-80 overflow-y-auto p-4 sm:p-6 space-y-3" role="log" aria-live="polite" aria-label="Messages">
            {msgs.length === 0 && <p className="text-sm opacity-70">No messages yet. Say hello and agree a time and a public place.</p>}
            {msgs.map((m) => <div key={m.id} className={`max-w-[88%] sm:max-w-[80%] break-words px-4 py-3 text-sm border ${m.mine ? 'ml-auto bg-ink text-alabaster border-ink' : 'bg-alabaster border-line'}`}><p className="label opacity-70 mb-1">{m.mine ? 'You' : m.from}</p>{m.text}</div>)}
            <div aria-hidden="true" />
          </div>
          {!done && <form onSubmit={send} className="flex gap-3 mt-3"><label className="flex-1 min-w-0"><span className="sr-only">Message</span><input className="field" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message" /></label><button className="btn-ink">Send</button></form>}
        </section>
      </div>
    </div>
  );
}
