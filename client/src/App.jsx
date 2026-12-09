import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Nav from './components/Nav.jsx';
import Footer from './components/Footer.jsx';
import { useMagneticButtons } from './components/Magnetic.jsx';
import { Skeletons } from './components/ui.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { editorialEase, useLite } from './lib/perf.js';
import { api } from './lib/api.js';

const Landing = lazy(() => import('./pages/Landing.jsx'));
const Discover = lazy(() => import('./pages/Discover.jsx'));
const ItemDetail = lazy(() => import('./pages/ItemDetail.jsx'));
const Report = lazy(() => import('./pages/Report.jsx'));
const Auth = lazy(() => import('./pages/Auth.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const MatchPage = lazy(() => import('./pages/MatchPage.jsx'));
const VerifyPage = lazy(() => import('./pages/VerifyPage.jsx'));
const RecoveryPage = lazy(() => import('./pages/RecoveryPage.jsx'));

function Protected({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="p-10"><Skeletons /></div>;
  return user ? children : <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;
}

function DemoBanner() {
  const [h, setH] = useState(null);
  useEffect(() => { api('/health').then(setH).catch(() => {}); }, []);
  if (!h || (h.ai.enabled && h.storage === 'cloudinary')) return null;
  return (
    <p className="bg-ink text-alabaster text-xs px-5 py-2 text-center" role="note">
      Demo fallback active: {!h.ai.enabled && 'Gemini credentials are not configured, so analysis uses a simple keyword method. '}{h.storage !== 'cloudinary' && 'Cloudinary is not configured, so photos are stored compressed in the database.'}
    </p>
  );
}

export default function App() {
  const loc = useLocation();
  const lite = useLite();
  const previousPath = useRef();
  useMagneticButtons();
  useLayoutEffect(() => {
    if (previousPath.current === loc.pathname) return;
    previousPath.current = loc.pathname;
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [loc.pathname]);
  const P = (el) => <Protected>{el}</Protected>;
  return (
    <>
      <DemoBanner />
      <Nav />
      <main id="main">
        <Suspense fallback={<div className="max-w-5xl mx-auto p-10"><Skeletons /></div>}>
          <motion.div key={loc.pathname} initial={lite || loc.key === 'default' ? false : { opacity: .88 }} animate={{ opacity: 1 }} transition={{ duration: lite ? 0 : .32, ease: editorialEase }}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/discover" element={<Discover />} />
              <Route path="/items/:id" element={<ItemDetail />} />
              <Route path="/login" element={<Auth mode="login" />} />
              <Route path="/register" element={<Auth mode="register" />} />
              <Route path="/report" element={P(<Report />)} />
              <Route path="/dashboard" element={P(<Dashboard />)} />
              <Route path="/matches/:id" element={P(<MatchPage />)} />
              <Route path="/verify/:id" element={P(<VerifyPage />)} />
              <Route path="/recovery/:id" element={P(<RecoveryPage />)} />
              <Route path="*" element={<div className="max-w-3xl mx-auto px-5 py-24"><h1 className="font-serif text-display">Nothing here<span className="text-terra">.</span></h1><p className="mt-6">This page does not exist. <a className="link-u" href="/">Return home</a>.</p></div>} />
            </Routes>
          </motion.div>
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
