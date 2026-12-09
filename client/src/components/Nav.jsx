import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Bell, Menu, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { editorialEase, useLite } from '../lib/perf.js';
import { useScrollChrome } from '../lib/useScrollChrome.js';

export const Wordmark = ({ className = '' }) => <Link to="/" className={`wordmark inline-block font-serif font-bold leading-none tracking-[-0.055em] ${className}`} aria-label="RETRACE home">RETRACE<span className="text-terra">.</span></Link>;

function ProfileMenu({ name, lite }) {
  const [open, setOpen] = useState(false);
  const region = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => { if (!region.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  return (
    <div ref={region} className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={(event) => {
      if (event.key === 'Escape' && open) { setOpen(false); trigger.current?.focus(); }
    }}>
      <button ref={trigger} type="button" className="nav-icon grid h-10 w-9 place-items-center" aria-label="Profile menu" title="Profile menu" aria-expanded={open} aria-controls="profile-menu" onClick={() => setOpen(!open)}><UserRound size={18} strokeWidth={1.6} aria-hidden="true" /></button>
      <AnimatePresence initial={false}>
        {open && <motion.div id="profile-menu" className="absolute right-0 top-full mt-2 w-56 border border-line bg-alabaster" initial={lite ? false : { opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={{ duration: lite ? 0 : .22, ease: editorialEase }}>
          <p className="muted break-words border-b border-line px-4 py-3">{name}</p>
          <Link className="block px-4 py-3 hover:bg-surface" to="/dashboard?tab=profile" onClick={() => setOpen(false)}>Profile settings</Link>
        </motion.div>}
      </AnimatePresence>
    </div>
  );
}

export default function Nav() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const lite = useLite();
  const header = useRef(null);
  const progress = useRef(null);
  const topButton = useRef(null);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  useScrollChrome(header, progress, topButton);
  useEffect(() => {
    if (!user) { setUnread(0); return undefined; }
    const load = () => api('/notifications').then((d) => setUnread(d.unread)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [user]);
  const links = [['/discover', 'Discover'], ['/#how-it-works', 'How it works'], ['/dashboard', 'Dashboard']];
  return (
    <>
    <div ref={progress} className="scroll-progress" aria-hidden="true" />
    <header ref={header} className="site-header sticky top-0 z-40 bg-alabaster border-b border-line">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:bg-ink focus:text-alabaster focus:px-4 focus:py-2">Skip to content</a>
      <div className="editorial-container flex items-center justify-between h-[var(--nav-height)]">
        <Wordmark className="text-[1.75rem] md:text-[2rem]" />
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 lg:gap-10 text-sm font-semibold">
          {links.map(([to, l]) => (to.includes('#') ? <Link key={l} to={to} className="link-u">{l}</Link> : <NavLink key={l} to={to} className="link-u">{l}</NavLink>))}
          {user ? (
            <>
              <div className="flex items-center gap-1">
                <Link to="/dashboard?tab=notifications" className="nav-icon relative grid h-11 w-10 place-items-center" aria-label={`Notifications, ${unread} unread`} title="Notifications">
                  <Bell size={18} strokeWidth={1.6} aria-hidden="true" />
                  <AnimatePresence initial={false}>
                    {unread > 0 && <motion.span key={unread} className="absolute top-1 right-0 bg-terra-deep text-white text-[10px] font-bold min-w-4 h-4 px-1 grid place-items-center" initial={lite ? false : { opacity: 0, scale: .82 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: lite ? 0 : .2, ease: editorialEase }} aria-hidden="true">{unread}</motion.span>}
                  </AnimatePresence>
                </Link>
                <ProfileMenu name={user.name} lite={lite} />
                <button className="link-u ml-3" onClick={async () => { await logout(); nav('/'); }}>Sign out</button>
              </div>
            </>
          ) : <NavLink to="/login" className="link-u">Sign in</NavLink>}
        </nav>
        <button className="md:hidden grid h-11 w-11 place-items-center border border-line" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-nav" aria-label="Menu">{open ? <X size={20} strokeWidth={1.6} /> : <Menu size={20} strokeWidth={1.6} />}</button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.nav id="mobile-nav" aria-label="Mobile" className="absolute inset-x-0 top-full md:hidden overflow-hidden border-y border-line bg-alabaster" onClick={() => setOpen(false)}
            initial={lite ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={lite ? undefined : { opacity: 0, height: 0 }} transition={{ duration: lite ? 0 : .35, ease: editorialEase }}>
            <div className="editorial-container grid py-3 divide-y divide-line font-serif text-2xl">
              {links.map(([to, l]) => <Link key={l} className="py-3" to={to}>{l}</Link>)}
              {user && <Link className="py-3" to="/dashboard?tab=profile">Profile settings</Link>}
              {user ? <button className="py-3 text-left" onClick={async () => { await logout(); nav('/'); }}>Sign out</button> : <Link className="py-3" to="/login">Sign in</Link>}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
    <button ref={topButton} type="button" className="back-to-top" aria-label="Back to top" title="Back to top" onClick={() => {
      header.current?.querySelector('a[href="/"]')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: lite ? 'instant' : 'smooth' });
    }}><ArrowUp size={19} strokeWidth={1.5} aria-hidden="true" /></button>
    </>
  );
}
