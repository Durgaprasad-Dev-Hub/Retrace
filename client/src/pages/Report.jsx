import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import LocationPicker from '../components/LocationPicker.jsx';
import Timeline from '../components/Timeline.jsx';
import { BusyMark, ErrorNote } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { editorialEase, useLite } from '../lib/perf.js';
import { useToast } from '../context/ToastContext.jsx';

const CATS = ['phone', 'wallet', 'keys', 'bag', 'watch', 'jewelry', 'laptop', 'headphones', 'clothing', 'documents', 'umbrella', 'glasses', 'other'];
const STEPS = ['Photo', 'Details', 'When and where', 'Private proof'];
const today = () => new Date().toISOString().slice(0, 10);

export default function Report() {
  const [sp] = useSearchParams();
  const toast = useToast();
  const lite = useLite();
  const [type, setType] = useState(sp.get('type') === 'found' ? 'found' : 'lost');
  const [step, setStep] = useState(0);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [ai, setAi] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [drag, setDrag] = useState(false);
  const [done, setDone] = useState(null);
  const [runs, setRuns] = useState([]);
  const [f, setF] = useState({ title: '', category: 'other', colors: '', brand: '', material: '', description: '', distinguishing: '', date: today(), time: '12:00', locationLabel: '', publicLabel: '', privateDetails: '' });
  const [loc, setLoc] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const fileRef = useRef(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const head = useRef(null);
  useEffect(() => { head.current?.focus(); }, [step, done]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const upload = async (file) => {
    setErr(null);
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setErr(new Error('Use a JPEG, PNG or WebP image.'));
    if (file.size > 5 * 1024 * 1024) return setErr(new Error('Image must be 5 MB or smaller.'));
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('hint', f.title);
      fd.append('image', file);
      const r = await api('/items/upload', { method: 'POST', form: fd });
      setImage(r.image);
      setAi({ source: r.analysis.source, mode: r.aiMode });
      const a = r.analysis;
      setF((p) => ({ ...p, title: p.title || a.title, category: a.category, colors: p.colors || a.colors.join(', '), brand: p.brand || a.brand, material: p.material || a.material, description: p.description || a.description, distinguishing: p.distinguishing || a.distinguishingFeatures.join('\n') }));
      if (a.privateEvidenceSuggestions?.length) setEvidence(a.privateEvidenceSuggestions.slice(0, 3));
      toast(r.analysis.source === 'gemini' ? 'Details drafted by AI. Please check them.' : 'Photo saved. AI is in demo fallback, so please fill in details yourself.');
    } catch (e) { setErr(e); setPreview(null); } finally { setBusy(false); }
  };

  const valid = [
    true,
    f.title.trim().length >= 3,
    loc?.lat != null && loc?.lng != null && f.publicLabel.trim().length >= 2 && Boolean(f.date),
    true,
  ];
  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const body = {
        type, title: f.title.trim(), category: f.category, colors: f.colors.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 5), brand: f.brand.trim(), material: f.material.trim(),
        description: f.description.trim(), distinguishing: f.distinguishing.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6), images: image ? [image] : [],
        eventAt: new Date(`${f.date}T${f.time || '12:00'}`).toISOString(), lat: loc.lat, lng: loc.lng, locationLabel: f.locationLabel.trim(), publicLabel: f.publicLabel.trim(),
        privateDetails: f.privateDetails.trim(), evidence: evidence.filter((e) => e.label.trim() && e.value.trim()),
      };
      const r = await api('/items', { method: 'POST', body });
      setDone(r);
      api(`/agents/runs?itemId=${r.item.id}`).then((x) => setRuns(x.runs)).catch(() => {});
    } catch (e) { setErr(x(e)); } finally { setBusy(false); }
  };
  const x = (e) => (e.issues?.length ? new Error(e.issues.map((i) => `${i.path}: ${i.message}`).join('. ')) : e);

  if (done) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-16 text-center">
        <motion.div initial={lite ? false : { scale: .94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: lite ? 0 : .32, ease: editorialEase }} className="mx-auto w-24 h-24 border border-ink grid place-items-center mb-8" aria-hidden="true">
          <motion.svg width="48" height="48" viewBox="0 0 48 48"><motion.path d="M8 26l12 12L40 10" fill="none" stroke="#C84B31" strokeWidth="4" initial={lite ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: lite ? 0 : .5, delay: lite ? 0 : .12, ease: editorialEase }} /></motion.svg>
        </motion.div>
        <h1 ref={head} tabIndex={-1} className="page-title outline-none">Case {done.item.caseNo} <i>is open</i>.</h1>
        <p className="mt-6 max-w-lg mx-auto">{done.pipeline?.matches ? `The agents ranked ${done.pipeline.matches} potential match${done.pipeline.matches > 1 ? 'es' : ''}. Both people are notified.` : 'No match yet. RETRACE will keep watching and notify you the moment a likely report arrives.'}</p>
        <div className="text-left max-w-md mx-auto mt-10"><p className="label mb-4">What the agents did</p><Timeline runs={runs} /></div>
        <div className="mt-8 flex gap-4 justify-center flex-wrap"><Link className="btn-primary" to={`/items/${done.item.id}`}>View your report</Link><Link className="btn-line" to="/dashboard">Go to dashboard</Link></div>
      </div>
    );
  }

  const drafted = ai?.source === 'gemini' ? 'analysis-drafted' : '';
  const titleNeedsWork = f.title.length > 0 && !valid[1];

  return (
    <div className="page-shell split-page">
      <aside className="page-aside">
        <h1 ref={head} tabIndex={-1} className="font-serif text-5xl lg:text-6xl outline-none">{type === 'lost' ? <>Report a <i>lost</i> item</> : <>Report a <i>found</i> item</>}</h1>
        <div className="mt-8 segmented" role="group" aria-label="Report type">
          {['lost', 'found'].map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={`px-5 py-2 text-sm capitalize ${type === t ? 'bg-ink text-alabaster' : ''}`}>{t}</button>)}
        </div>
        <ol className="mt-8 border-b border-line" aria-label="Progress">
          {STEPS.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={`flex gap-3 items-baseline border-t border-line py-3 ${i === step ? 'font-bold text-terra-deep' : 'muted'}`}><span className="label w-14">Step {i + 1}</span>{s}</li>)}
        </ol>
        <div className="h-px bg-alabaster" role="progressbar" aria-label="Report form progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
          <motion.div className="h-full origin-left bg-terra" initial={false} animate={{ scaleX: (step + 1) / STEPS.length }} transition={{ duration: lite ? 0 : .3, ease: editorialEase }} />
        </div>
        <p className="text-sm mt-8 opacity-80">{type === 'lost' ? 'Private proof is used only to verify claims. It is never shown to anyone.' : 'Write down what only the owner could know. The real owner will be asked questions built from it, and you will never be asked to share it.'}</p>
      </aside>

      <form className="page-content w-full lg:max-w-4xl" onSubmit={(e) => { e.preventDefault(); if (step < 3) { if (valid[step]) setStep(step + 1); } else submit(); }} noValidate>
        <ErrorNote error={err} />
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={lite ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={lite ? undefined : { opacity: 0, transition: { duration: .15 } }} transition={{ duration: lite ? 0 : .42, ease: editorialEase }}>
            {step === 0 && (
              <fieldset className="group min-w-0">
                <legend className="font-serif text-3xl mb-4">Add a photo</legend>
                <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files[0]); }}
                  data-drag={drag || undefined} className={`upload-zone border border-dashed ${drag ? 'border-terra' : 'border-ink'} min-h-[clamp(15rem,36vw,25rem)] grid place-items-center overflow-hidden bg-surface text-center p-6 relative`}>
                  <AnimatePresence initial={false} mode="popLayout">
                    {preview ? <motion.img key={preview} src={preview} alt="Preview of the uploaded item" className="max-h-80 w-full object-contain" initial={lite ? false : { opacity: 0, scale: .985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: lite ? 0 : .26, ease: editorialEase }} /> : <motion.div key="upload-help" initial={lite ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: lite ? 0 : .2 }}><ImagePlus size={24} strokeWidth={1.5} className="mx-auto mb-3" aria-hidden="true" /><p>Drag a photo here, or choose a file</p><p className="text-xs opacity-70 mt-1">JPEG, PNG or WebP, up to 5 MB. Location metadata is removed.</p></motion.div>}
                  </AnimatePresence>
                  {busy && preview && !lite && <div className="analysis-scan" aria-hidden="true" />}
                  <input ref={fileRef} id="photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files[0])} />
                </div>
                <div className="flex gap-4 mt-4 items-center flex-wrap">
                  <label htmlFor="photo" className="btn-ink cursor-pointer group-has-[#photo:focus-visible]:outline group-has-[#photo:focus-visible]:outline-2 group-has-[#photo:focus-visible]:outline-offset-4 group-has-[#photo:focus-visible]:outline-terra-deep">{busy ? 'Analysing photo' : preview ? 'Replace photo' : 'Choose photo'}</label>
                  {busy ? <span role="status" className="inline-flex items-center gap-2 text-sm muted"><BusyMark /> Checking image details</span> : ai && <span className="label">{ai.source === 'gemini' ? 'Analysed by Gemini' : 'Demo fallback: no AI key'}</span>}
                </div>
                <p className="text-sm mt-4 opacity-80">No photo? You can continue and describe the item in words.</p>
              </fieldset>
            )}
            {step === 1 && (
              <fieldset className="space-y-5">
                <legend className="font-serif text-3xl mb-2">What is it?</legend>
                {ai?.source === 'gemini' && <p className="text-sm border border-line p-3">These fields were drafted from your photo. Edit anything that is wrong.</p>}
                <div className={drafted}>
                  <label className="block"><span className="label">Title</span><input className="field mt-1" required value={f.title} onChange={set('title')} maxLength={120} aria-invalid={titleNeedsWork} aria-describedby={titleNeedsWork ? 'report-title-feedback' : undefined} /></label>
                  {titleNeedsWork && <p id="report-title-feedback" className="error-note text-xs mt-1 text-terra-deep">Enter at least 3 characters.</p>}
                </div>
                <div className={`grid sm:grid-cols-2 gap-5 ${drafted}`}>
                  <label className="block"><span className="label">Category</span><select className="field mt-1" value={f.category} onChange={set('category')}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
                  <label className="block"><span className="label">Colours (comma separated)</span><input className="field mt-1" value={f.colors} onChange={set('colors')} /></label>
                  <label className="block"><span className="label">Brand</span><input className="field mt-1" value={f.brand} onChange={set('brand')} /></label>
                  <label className="block"><span className="label">Material</span><input className="field mt-1" value={f.material} onChange={set('material')} /></label>
                </div>
                <div className={drafted}>
                  <label className="block"><span className="label">Public description</span><textarea className="field mt-1" rows={4} value={f.description} onChange={set('description')} maxLength={1500} /><span className="text-xs opacity-70">Visible to everyone. Leave out serial numbers, names and anything only the owner should know.</span></label>
                  <p className="text-right text-xs tabular-nums muted" aria-label={`${f.description.length} of 1500 characters`}>{f.description.length} / 1500</p>
                </div>
                <label className="block"><span className="label">Distinguishing features (one per line)</span><textarea className="field mt-1" rows={3} value={f.distinguishing} onChange={set('distinguishing')} /></label>
              </fieldset>
            )}
            {step === 2 && (
              <fieldset className="space-y-5">
                <legend className="font-serif text-3xl mb-2">When and where</legend>
                <div className="grid grid-cols-2 gap-5">
                  <label className="block"><span className="label">Date</span><input className="field mt-1" type="date" max={today()} required value={f.date} onChange={set('date')} /></label>
                  <label className="block"><span className="label">Approximate time</span><input className="field mt-1" type="time" value={f.time} onChange={set('time')} /></label>
                </div>
                <LocationPicker value={loc} onChange={(v) => setLoc((p) => ({ ...(p || {}), ...v }))} />
                <label className="block"><span className="label">Area name shown publicly</span><input className="field mt-1" required value={f.publicLabel} onChange={set('publicLabel')} placeholder="Ameerpet area" maxLength={160} /><span className="text-xs opacity-70">Public pins are rounded to about 1 km.</span></label>
                <label className="block"><span className="label">Exact place (private)</span><input className="field mt-1" value={f.locationLabel} onChange={set('locationLabel')} placeholder="Bench outside exit 2" maxLength={160} /></label>
                {!valid[2] && <p className="text-sm text-terra-deep">Place a marker, give a public area name and choose a date to continue.</p>}
              </fieldset>
            )}
            {step === 3 && (
              <fieldset className="space-y-5">
                <legend className="font-serif text-3xl mb-2">Private proof</legend>
                <p className="text-sm max-w-prose">{type === 'found' ? 'Add details only the true owner would know. Verification questions are generated from these. The answers never leave the server.' : 'Optional. Add details you would use to prove the item is yours.'}</p>
                <label className="block"><span className="label">Private details</span><textarea className="field mt-1" rows={3} value={f.privateDetails} onChange={set('privateDetails')} maxLength={1000} placeholder="What is inside, marks under the surface, accessories" /></label>
                <div>
                  <p className="label mb-2">Specific evidence (up to 5)</p>
                  {evidence.map((e, i) => (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 sm:gap-3 mb-3">
                      <input className="field" aria-label={`Evidence ${i + 1} label`} placeholder="Engraving on the back" value={e.label} onChange={(ev) => setEvidence((p) => p.map((x2, j) => (j === i ? { ...x2, label: ev.target.value } : x2)))} />
                      <input className="field" aria-label={`Evidence ${i + 1} value`} placeholder="Value" value={e.value} onChange={(ev) => setEvidence((p) => p.map((x2, j) => (j === i ? { ...x2, value: ev.target.value } : x2)))} />
                      <button type="button" className="px-3 border border-line" aria-label={`Remove evidence ${i + 1}`} onClick={() => setEvidence((p) => p.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
                    </div>
                  ))}
                  {evidence.length < 5 && <button type="button" className="link-u text-sm inline-flex gap-2 items-center" onClick={() => setEvidence((p) => [...p, { label: '', value: '' }])}><Plus size={16} aria-hidden="true" />Add evidence</button>}
                </div>
              </fieldset>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="flex flex-wrap justify-between gap-3 mt-10 pt-6 rule">
          <button type="button" className="btn-line" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>Back</button>
          <button className="btn-primary" disabled={busy || !valid[step]} aria-busy={busy}>{busy && <BusyMark />}{busy ? 'Working' : step < 3 ? (step === 0 && !image ? 'Continue without photo' : 'Continue') : `Submit ${type} report`}</button>
        </div>
      </form>
    </div>
  );
}
