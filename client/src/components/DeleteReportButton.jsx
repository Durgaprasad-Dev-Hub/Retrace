import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Trash2 } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { editorialEase, useLite } from '../lib/perf.js';
import { BusyMark } from './ui.jsx';

export default function DeleteReportButton({ item, onDeleted, className = '' }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const cancel = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const toast = useToast();
  const lite = useLite();
  const blocked = item.status === 'recovering';

  useEffect(() => {
    if (!open || !dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    cancel.current?.focus();
  }, [open]);

  async function confirm() {
    setBusy(true);
    try {
      await api(`/items/${item.id}`, { method: 'DELETE' });
    } catch (error) {
      setOpen(false);
      toast(error.message, 'error');
      return;
    } finally {
      setBusy(false);
    }
    setOpen(false);
    toast('Report deleted.');
    onDeleted(item.id);
  }

  if (!item.mine) return null;
  return (
    <>
      <button ref={trigger} type="button" className={`btn-line ${className}`} onClick={() => setOpen(true)} disabled={blocked}
        aria-label={`Delete report ${item.title}`} title={blocked ? 'This report is part of an active recovery' : undefined}>
        <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" /> Delete report
      </button>
      <AnimatePresence initial={false} onExitComplete={() => {
        dialog.current?.close();
        requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
      }}>
        {open && <motion.dialog ref={dialog} className="photo-dialog w-[min(92vw,30rem)]" aria-labelledby={titleId} aria-describedby={descriptionId}
          onCancel={(event) => { event.preventDefault(); if (!busy) setOpen(false); }}
          initial={lite ? false : { opacity: 0, scale: .985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: lite ? 0 : .22, ease: editorialEase }}>
          <div className="p-6 sm:p-8">
            <h2 id={titleId} className="text-3xl">Delete this report?</h2>
            <p id={descriptionId} className="mt-3 muted"><strong className="text-ink">{item.title}</strong> will be permanently deleted and its matches and verification requests will be removed.</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button ref={cancel} type="button" className="btn-line" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
              <button type="button" className="btn-primary" onClick={confirm} disabled={busy} aria-busy={busy}>{busy && <BusyMark />}{busy ? 'Deleting' : 'Delete report'}</button>
            </div>
          </div>
        </motion.dialog>}
      </AnimatePresence>
    </>
  );
}
