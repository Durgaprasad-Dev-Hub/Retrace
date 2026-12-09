import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BusyMark, ErrorNote, Skeletons } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useToast } from '../context/ToastContext.jsx';

export default function VerifyPage() {
  const { id } = useParams();
  const toast = useToast();
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const [ans, setAns] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const load = () => api(`/verification/${id}`).then((r) => setS(r.session)).catch(setErr);
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <div className="max-w-3xl mx-auto px-5 py-16"><ErrorNote error={err} /></div>;
  if (!s) return <div className="max-w-3xl mx-auto px-5 py-16"><Skeletons /></div>;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const r = await api(`/verification/${id}/answer`, { method: 'POST', body: { answers: s.questions.map((q) => ({ id: q.id, answer: ans[q.id] || '' })) } });
      setS(r.session);
      if (r.session.status === 'pending') toast(`Those answers did not match. ${r.session.attemptsLeft} attempt${r.session.attemptsLeft === 1 ? '' : 's'} left.`, 'error');
    } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const review = async (decision) => { try { const r = await api(`/verification/${id}/review`, { method: 'POST', body: { decision, note: note || undefined } }); setS(r.session); toast(decision === 'approve' ? 'Claim approved.' : 'Claim rejected.'); } catch (x) { toast(x.message, 'error'); } };
  const msg = { verified: 'Ownership verified.', needs_review: 'Close, but not conclusive. The finder will review your answers.', rejected: 'The finder did not approve this claim.', locked: 'No attempts left. This claim is locked.', pending: '' }[s.status];
  return (
    <div className="max-w-3xl mx-auto page-gutter py-[var(--page-space)]">
      <p className="label text-terra-deep">Ownership verification</p>
      <h1 className="page-title mt-3 mb-8">{s.role === 'claimant' ? <>Prove it&rsquo;s <i>yours</i></> : <>A claim on <i>your</i> found item</>}</h1>
      <ErrorNote error={err} />
      {msg && <p role="status" className="surface-panel mt-8 font-semibold border-l-2 border-l-terra">{msg}</p>}
      {s.recoveryId && <Link className="btn-primary mt-6" to={`/recovery/${s.recoveryId}`}>Arrange handover</Link>}
      {s.role === 'claimant' && s.status === 'pending' && (
        <form onSubmit={submit} className="mt-10 space-y-7">
          <p className="surface-panel text-sm">Answer from memory. You have {s.attemptsLeft} attempt{s.attemptsLeft === 1 ? '' : 's'}. Answers are checked on the server and never shown back.</p>
          {s.questions.map((q) => (
            <label key={q.id} className="block border-t border-line pt-6"><span className="font-serif text-2xl block mb-2">{q.text}</span><input className="field" required maxLength={300} value={ans[q.id] || ''} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} autoComplete="off" /></label>
          ))}
          <button className="btn-primary" disabled={busy} aria-busy={busy}>{busy && <BusyMark />}{busy ? 'Checking' : 'Submit answers'}</button>
        </form>
      )}
      {s.role === 'finder' && s.status === 'pending' && <p className="mt-8">The claimant is answering questions built from the private details you provided. You will be notified if a review is needed.</p>}
      {s.role === 'finder' && s.status === 'needs_review' && (
        <div className="mt-10">
          <p className="mb-4 text-sm">Compare these answers with the private details you wrote down. Only approve if you are confident.</p>
          {s.review?.map((r) => <div key={r.question} className="rule py-4"><p className="label">{r.question}</p><p className="mt-1">{r.answer || 'No answer'}</p></div>)}
          <label className="block mt-6"><span className="label">Note (optional)</span><input className="field mt-1" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="flex flex-wrap gap-3 mt-6"><button className="btn-primary" onClick={() => review('approve')}>Approve claim</button><button className="btn-line" onClick={() => review('reject')}>Reject claim</button></div>
        </div>
      )}
    </div>
  );
}
