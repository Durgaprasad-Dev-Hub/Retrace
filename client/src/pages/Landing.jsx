import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import Reveal from '../components/Reveal.jsx';
import Magnetic from '../components/Magnetic.jsx';
import ItemRow, { ReportPhoto } from '../components/ItemRow.jsx';
import CountUp from '../components/CountUp.jsx';
import { Empty, Skeleton } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { editorialEase, fmtDate, useLite } from '../lib/perf.js';

const STAGES = [
  ['Report', 'Describe the item and add a photo. The vision agent drafts the title, colours, brand and a description for you to correct.'],
  ['Retrieve', 'Indexed geographic and time queries narrow thousands of reports to a short list before any expensive comparison.'],
  ['Rank', 'Appearance, wording, place and timing are weighted 40, 30, 20 and 10, with each factor explained.'],
  ['Verify', 'The owner answers questions built from details only the finder wrote down. Similarity alone never approves a claim.'],
  ['Hand over', 'A private chat, public meeting suggestions and a single-use code close the case for both reports.'],
];

function Stat({ n, label }) {
  const row = useRef(null);
  const visible = useInView(row, { once: true, amount: .4 });

  return (
    <div ref={row} className="landing-stat">
      <dt className="label order-2 muted">{label}</dt>
      <dd className="font-serif leading-none tabular-nums">
        <CountUp value={n} visible={visible} />
      </dd>
    </div>
  );
}

function heroEntrance(lite, delay = 0, distance = 8) {
  return {
    initial: lite ? false : { opacity: 0, y: distance },
    animate: { opacity: 1, y: typeof distance === 'string' ? '0%' : 0 },
    transition: { duration: lite ? 0 : .64, delay: lite ? 0 : delay, ease: editorialEase },
  };
}

function HeroTitle({ lite }) {
  return (
    <h1 className="hero-title">
      <span className="hero-reveal-line"><motion.span className="block" {...heroEntrance(lite, 0, '32%')}>Lost something?</motion.span></span>
      <span className="hero-reveal-line"><motion.span className="block" {...heroEntrance(lite, .08, '32%')}><i>Let&rsquo;s <span className="hero-emphasis">find it.</span></i></motion.span></span>
    </h1>
  );
}

function ReportActions() {
  return (
    <div className="report-actions">
      <Magnetic><Link to="/report?type=lost" className="btn-primary w-full">I Lost Something</Link></Magnetic>
      <Magnetic><Link to="/report?type=found" className="btn-line w-full">I Found Something</Link></Magnetic>
    </div>
  );
}

function FeaturedReport({ item, lite }) {
  return (
    <Link to={`/items/${item.id}`} className="featured-report photo-hover" aria-label={`${item.title}, ${item.caseNo}`}>
      <div className="featured-report-media photo-frame relative">
        <Magnetic as="div" className="h-full" strength={.045}>
          <motion.div className="h-full" initial={lite ? false : { scale: 1.04 }} animate={{ scale: 1 }} transition={{ duration: lite ? 0 : .7, ease: editorialEase }}>
            <div className={`h-full ${!lite && item.images?.[0] ? 'hero-photo-drift' : ''}`}><ReportPhoto item={item} alt={item.title} priority /></div>
          </motion.div>
        </Magnetic>
        <span className="absolute left-4 top-4 bg-alabaster px-3 py-1.5 label">{item.caseNo}</span>
      </div>
      <div className="featured-report-caption">
        <div className="min-w-0">
          <p className="label text-terra-deep capitalize">{item.type} <span className="muted normal-case">&middot; {fmtDate(item.eventAt)}</span></p>
          <p className="font-serif featured-report-title">{item.title}</p>
        </div>
        <div className="featured-report-details">
          <div className="min-w-0 text-right text-xs">
            <p className="font-semibold capitalize">{item.status}</p>
            <p className="muted line-clamp-1">{item.location?.label}</p>
          </div>
          <ArrowUpRight size={20} strokeWidth={1.5} className="report-card-arrow" aria-hidden="true" />
        </div>
      </div>
    </Link>
  );
}

export default function Landing() {
  const lite = useLite();
  const { hash, key } = useLocation();
  const navigationType = useNavigationType();
  const [items, setItems] = useState(null);
  const [stats, setStats] = useState(null);
  const scrolledKey = useRef(null);
  useEffect(() => {
    api('/items?limit=4').then((d) => setItems(d.items)).catch(() => setItems([]));
    api('/stats').then(setStats).catch(() => {});
  }, []);
  useLayoutEffect(() => {
    if (items === null || !hash || scrolledKey.current === key) return;
    scrolledKey.current = key;
    const howItWorksLink = hash === '#how-it-works' && navigationType !== 'POP';
    // Wait for the report gallery above the anchor so its position is stable.
    if (howItWorksLink || window.scrollY === 0) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start', behavior: howItWorksLink && !lite ? 'smooth' : 'instant' });
    }
  }, [hash, items, key, lite, navigationType]);
  const featured = items?.[0];
  const recent = items?.length > 1 ? items.slice(1) : items;

  return (
    <>
      <section className="editorial-container landing-hero" data-empty={items?.length === 0 || undefined} data-lite={lite || undefined}>
        <div className="min-w-0">
          <p className="hero-kicker label mb-4 text-terra-deep">AI-assisted lost and found</p>
          <HeroTitle lite={lite} />
          <motion.p className="hero-copy" {...heroEntrance(lite, .14)}>RETRACE reads photos and descriptions, compares them with every report nearby, and asks the claimed owner what only the real owner would know. Then it arranges a safe handover.</motion.p>
          <motion.div className="mt-6 lg:mt-8" {...heroEntrance(lite, .2)}><ReportActions /></motion.div>
        </div>
        {featured && <FeaturedReport item={featured} lite={lite} />}
        {items === null && <div className="featured-report" role="status" aria-label="Loading featured report"><Skeleton className="featured-report-media" /><Skeleton className="mt-3 h-10 w-2/3" /></div>}
        <a href="#recent-reports" className="hero-scroll link-u" aria-label="Scroll to recently reported items"><ArrowDown size={14} strokeWidth={1.5} aria-hidden="true" /> Recent reports</a>
      </section>

      <section className="landing-statistics" aria-label="Platform statistics">
        <dl className="editorial-container stats-grid">
          <Stat n={stats?.lost + stats?.found} label="Reports" />
          <Stat n={stats?.matches} label="Matches ranked" />
          <Stat n={stats?.recovered} label="Recovered" />
        </dl>
      </section>

      <section className="editorial-container landing-section" aria-labelledby="recent-reports">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6 lg:mb-8">
          <h2 id="recent-reports" className="section-title">Recently reported</h2>
          <Link to="/discover" className="link-u text-sm font-bold"><span className="inline-flex items-center gap-2">View all <ArrowRight size={17} strokeWidth={1.5} aria-hidden="true" /></span></Link>
        </div>
        {items === null && <div className="report-gallery" role="status" aria-label="Loading recent reports">{[0, 1, 2].map((i) => <div key={i}><Skeleton className="report-card-media" /><Skeleton className="mt-4 h-10 w-3/4" /></div>)}</div>}
        {items?.length === 0 && <Empty title="The archive is empty" action={<Link className="btn-ink" to="/report?type=found">File the first report</Link>}>Reports appear here as soon as someone files one. Seed the demo data with <code>npm run seed</code> to see a populated archive.</Empty>}
        {recent?.length > 0 && <div className="report-gallery">{recent.map((item, index) => <ItemRow key={item.id} item={item} layout="grid" index={index} />)}</div>}
      </section>

      <section id="how-it-works" className="border-t border-line" aria-labelledby="workflow-title">
        <div className="editorial-container landing-section">
          <Reveal><h2 id="workflow-title" className="section-title">Five agents, one <i>careful</i> handover.</h2></Reveal>
          <ol className="workflow-steps">
            {STAGES.map(([t, d], i) => (
              <Reveal as="li" i={i} key={t} className="stage-panel">
                <span className="stage-number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <div><h3 className="text-2xl">{t}</h3><p className="text-sm mt-2 muted">{d}</p></div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="landing-cta border-t border-line" aria-labelledby="report-cta-title">
        <div className="editorial-container landing-cta-content">
          <h2 id="report-cta-title" className="section-title">Report a lost or <i>found item.</i></h2>
          <ReportActions />
        </div>
      </section>
    </>
  );
}
