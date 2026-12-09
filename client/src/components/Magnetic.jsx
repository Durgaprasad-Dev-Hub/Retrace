import { useEffect, useRef } from 'react';
import { motion, useSpring } from 'framer-motion';
import { editorialSpring, useLite } from '../lib/perf.js';

const buttons = '.btn-primary, .btn-line, .btn-ink';
const offset = (value, limit) => Math.max(-limit, Math.min(limit, value));

/** Delegate hover feedback for shared action buttons without mounting a listener per button. */
export function useMagneticButtons() {
  const lite = useLite();
  useEffect(() => {
    if (lite || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    let active;
    let bounds;
    let lastX;
    let lastY;
    let frame = 0;
    function reset() {
      cancelAnimationFrame(frame);
      active?.style.removeProperty('--magnet-x');
      active?.style.removeProperty('--magnet-y');
      active = undefined;
      bounds = undefined;
    }
    function move(event) {
      if (event.pointerType !== 'mouse' || (event.clientX === lastX && event.clientY === lastY)) return;
      lastX = event.clientX;
      lastY = event.clientY;
      const button = event.target instanceof Element ? event.target.closest(buttons) : null;
      if (button !== active) reset();
      if (!button || button.matches(':disabled,[aria-disabled="true"]') || button.closest('[data-magnetic]')) return;
      active = button;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!button.isConnected) return;
        bounds ??= button.getBoundingClientRect();
        button.style.setProperty('--magnet-x', `${offset((event.clientX - bounds.left - bounds.width / 2) * .075, 4)}px`);
        button.style.setProperty('--magnet-y', `${offset((event.clientY - bounds.top - bounds.height / 2) * .075, 3)}px`);
      });
    }
    function leave(event) {
      if (active && (!(event.relatedTarget instanceof Node) || !active.contains(event.relatedTarget))) reset();
    }
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerout', leave, { passive: true });
    return () => {
      reset();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', leave);
    };
  }, [lite]);
}

/** Subtle magnetic hover for desktop pointers only. */
export default function Magnetic({ children, strength = .12, as: Tag = 'span', className = 'block' }) {
  const lite = useLite();
  const lastPointer = useRef([]);
  const x = useSpring(0, editorialSpring);
  const y = useSpring(0, editorialSpring);
  const move = (e) => {
    const [lastX, lastY] = lastPointer.current;
    if (lite || e.pointerType !== 'mouse' || (e.clientX === lastX && e.clientY === lastY)) return;
    lastPointer.current = [e.clientX, e.clientY];
    const r = e.currentTarget.getBoundingClientRect();
    x.set(offset((e.clientX - r.left - r.width / 2) * strength, 4));
    y.set(offset((e.clientY - r.top - r.height / 2) * strength, 3));
  };
  const reset = () => { x.set(0); y.set(0); };
  const Inner = motion[Tag];
  return <Tag data-magnetic="" onPointerMove={move} onPointerLeave={reset} className={className}><Inner className="block h-full" style={lite ? undefined : { x, y }}>{children}</Inner></Tag>;
}
