import { useEffect } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { editorialEase, useLite } from '../lib/perf.js';

export default function CountUp({ value, visible = true }) {
  const lite = useLite();
  const count = useMotionValue(0);
  const rounded = useTransform(count, (number) => String(Math.round(number)));
  const ready = Number.isFinite(value);

  useEffect(() => {
    if (lite || !visible || !ready) return undefined;
    const animation = animate(count, value, { duration: .48, ease: editorialEase });
    return () => animation.stop();
  }, [count, lite, ready, value, visible]);

  if (!ready) return '—';
  if (lite) return value;
  return <><span className="sr-only">{value}</span><motion.span aria-hidden="true">{rounded}</motion.span></>;
}
