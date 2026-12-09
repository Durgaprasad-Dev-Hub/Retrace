import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Plate from './Plate.jsx';
import Reveal from './Reveal.jsx';
import { RelativeTime, StatusTag } from './ui.jsx';
import { fmtDate } from '../lib/perf.js';

function LoadedPhoto({ src, alt, priority, category }) {
  const [state, setState] = useState('loading');
  if (state === 'failed') return <Plate category={category} label={alt || undefined} />;
  return <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined}
    className="report-image h-full w-full object-cover" data-pending={state === 'loading' || undefined} onLoad={() => setState('ready')} onError={() => setState('failed')} />;
}

export function ReportPhoto({ item, alt = '', priority = false }) {
  const src = item.images?.[0]?.url;
  return (
    <div className="photo-zoom report-photo">
      {src ? <LoadedPhoto key={src} src={src} alt={alt} priority={priority} category={item.category} /> : <Plate category={item.category} label={alt || undefined} />}
    </div>
  );
}

export default function ItemRow({ item, children, layout = 'list', index = 0 }) {
  if (layout === 'grid') {
    return (
      <Reveal as="article" i={index} className="report-card">
        <Link to={`/items/${item.id}`} className="photo-hover report-card-link" aria-label={item.title}>
          <div className="photo-frame report-card-media" aria-hidden="true"><ReportPhoto item={item} /></div>
          <div className="report-card-meta">
            <span className="font-semibold tabular-nums">{item.caseNo}</span>
            <span><span className="font-bold capitalize text-terra-deep">{item.type}</span> &middot; {fmtDate(item.eventAt)}</span>
          </div>
          <h3 className="report-card-title"><span className="report-card-title-text">{item.title}</span></h3>
          <div className="report-card-footer">
            <div className="min-w-0">
              <p className="muted break-words" title="Approximate area">{item.location?.label}</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-xs">
                <span className="font-semibold capitalize">{item.status}</span>
                {item.category && <span className="muted capitalize">&middot; {item.category}</span>}
                {item.isDemo && <span className="muted">&middot; Demo</span>}
                {item.createdAt && <span className="muted">&middot; <RelativeTime date={item.createdAt} /></span>}
              </p>
            </div>
            <ArrowUpRight size={19} strokeWidth={1.5} className="report-card-arrow" aria-hidden="true" />
          </div>
        </Link>
        {children}
      </Reveal>
    );
  }
  return (
    <Reveal as="article" i={index} className="min-w-0 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:grid-cols-[9rem_minmax(0,1fr)] items-start gap-4 sm:gap-6 py-5 rule">
      <Link to={`/items/${item.id}`} className="photo-frame photo-hover block aspect-square" aria-hidden="true" tabIndex={-1}>
        <ReportPhoto item={item} />
      </Link>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-2">
          <span className="label">{item.caseNo}</span>
          <span className={`label ${item.type === 'found' ? 'text-terra-deep' : ''}`}>{item.type}</span>
          <StatusTag status={item.status} />
          {item.isDemo && <span className="label opacity-60">Demo</span>}
        </div>
        <h3 className="text-2xl xl:text-3xl break-words"><Link to={`/items/${item.id}`} className="hover:text-terra-deep">{item.title}<ArrowUpRight size={15} strokeWidth={1.5} className="ml-1 inline-block" aria-hidden="true" /></Link></h3>
        <p className="text-sm mt-2 muted">{item.location?.label} &middot; {fmtDate(item.eventAt)}</p>
        <p className="mt-1 flex flex-wrap gap-x-2 text-xs muted"><span className="capitalize">{item.category}</span><RelativeTime date={item.createdAt} /></p>
        {children}
      </div>
    </Reveal>
  );
}
