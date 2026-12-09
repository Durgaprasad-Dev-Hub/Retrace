import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, X } from 'lucide-react';
import { ReportPhoto } from './ItemRow.jsx';
import { editorialEase, useLite } from '../lib/perf.js';

export default function PhotoPreview({ item }) {
  const src = item.images?.[0]?.url;
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const lite = useLite();
  const frame = 'photo-frame photo-hover aspect-[5/4] md:aspect-[4/3] mb-6';
  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  if (!src) return <div className={frame}><ReportPhoto item={item} alt={`Illustration for ${item.title}`} /></div>;
  return (
    <>
      <button ref={trigger} type="button" className={`${frame} relative block w-full cursor-zoom-in`} onClick={() => setOpen(true)} aria-label={`Enlarge photo of ${item.title}`} title="Enlarge photo">
        <ReportPhoto item={item} alt={item.title} priority />
        <span className="pointer-events-none absolute right-3 bottom-3 grid h-9 w-9 place-items-center bg-alabaster text-ink"><Maximize2 size={17} strokeWidth={1.5} aria-hidden="true" /></span>
      </button>
      <AnimatePresence initial={false} onExitComplete={() => {
        dialog.current?.close();
        requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
      }}>
        {open && <motion.dialog ref={dialog} className="photo-dialog" aria-label={`Photo of ${item.title}`}
          onCancel={(event) => { event.preventDefault(); setOpen(false); }} onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
          initial={lite ? false : { opacity: 0, scale: .985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .99 }} transition={{ duration: lite ? 0 : .24, ease: editorialEase }}>
          <div className="relative bg-surface">
            <img src={src} alt={item.title} className="photo-dialog-image" />
            <button type="button" className="absolute top-3 right-3 grid h-10 w-10 place-items-center border border-line bg-alabaster" aria-label="Close photo preview" onClick={() => setOpen(false)}><X size={20} strokeWidth={1.5} aria-hidden="true" /></button>
          </div>
        </motion.dialog>}
      </AnimatePresence>
    </>
  );
}
