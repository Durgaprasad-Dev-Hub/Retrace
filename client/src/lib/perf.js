import { useReducedMotion } from 'framer-motion';
export const editorialEase = [0.22, 1, 0.36, 1];
export const editorialSpring = { stiffness: 260, damping: 25, mass: .8 };
/** True when motion should be minimal: user preference, low-core or low-memory devices, or data saver. */
export function useLite() {
  const reduced = useReducedMotion();
  if (typeof navigator === 'undefined') return true;
  const weak = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2) || navigator.connection?.saveData;
  return Boolean(reduced || weak);
}
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
export const fmtDateTime = (d) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

const relativeTime = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });
const relativeUnits = [['year', 31557600], ['month', 2629800], ['day', 86400], ['hour', 3600], ['minute', 60]];

export function fmtRelative(date) {
  if (!date) return '';
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
  if (!Number.isFinite(seconds)) return '';
  if (Math.abs(seconds) < 60) return relativeTime.format(0, 'second');
  const [unit, divisor] = relativeUnits.find(([, size]) => Math.abs(seconds) >= size);
  return relativeTime.format(Math.trunc(seconds / divisor), unit);
}
