import { motion } from 'framer-motion';
import { editorialEase, useLite } from '../lib/perf.js';

/** Fade up once as the content enters the viewport. */
export default function Reveal({ children, i = 0, className = '', as = 'div', ...props }) {
  const lite = useLite();
  const Tag = motion[as];
  if (lite) { const Plain = as; return <Plain className={className} {...props}>{children}</Plain>; }
  return (
    <Tag className={className} {...props} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .12 }} transition={{ duration: .42, delay: Math.min(i, 4) * .065, ease: editorialEase }}>
      {children}
    </Tag>
  );
}
