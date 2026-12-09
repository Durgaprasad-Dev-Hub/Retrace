import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { editorialEase, useLite } from '../lib/perf.js';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const lite = useLite();
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, tone = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-4 right-4 sm:left-auto sm:w-96 z-50 space-y-2" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout={lite ? false : 'position'} initial={lite ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={lite ? undefined : { opacity: 0, y: 4 }} transition={{ duration: lite ? 0 : .32, ease: editorialEase }}
              className={`px-5 py-4 text-sm border-l-2 border border-line ${t.tone === 'error' ? 'bg-surface text-ink border-l-terra' : 'bg-alabaster border-l-ink'}`}>
              {t.tone === 'error' && <span className="label text-terra-deep block mb-1">Problem</span>}
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
