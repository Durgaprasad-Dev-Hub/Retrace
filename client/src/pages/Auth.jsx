import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BusyMark, ErrorNote } from '../components/ui.jsx';

export default function Auth({ mode }) {
  const isReg = mode === 'register';
  const { login, register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      if (isReg) await register(f); else await login({ email: f.email, password: f.password });
      toast(isReg ? 'Account created.' : 'Signed in.');
      nav(loc.state?.from || '/dashboard', { replace: true });
    } catch (x) {
      setErr(x.issues?.length ? new Error(x.issues.map((i) => `${i.path}: ${i.message}`).join('. ')) : x);
    } finally { setBusy(false); }
  };
  return (
    <div className="page-shell split-page">
      <div className="page-aside">
        <h1 className="page-title lg:max-w-md">{isReg ? <>Open a <i>case file</i>.</> : <>Welcome <i>back</i>.</>}</h1>
        <p className="mt-6 max-w-sm muted">{isReg ? 'One account to report lost and found items, verify owners and follow every recovery.' : 'Sign in to see your matches, verification requests and recoveries.'}</p>
      </div>
      <form onSubmit={submit} className="page-content w-full lg:max-w-2xl" noValidate>
        <ErrorNote error={err} />
        {isReg && <label className="block mb-6"><span className="label">Full name</span><input className="field mt-2" autoComplete="name" required value={f.name} onChange={set('name')} /></label>}
        <label className="block mb-6"><span className="label">Email</span><input className="field mt-2" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></label>
        <label className="block mb-8"><span className="label">Password</span><input className="field mt-2" type="password" autoComplete={isReg ? 'new-password' : 'current-password'} minLength={isReg ? 8 : 1} required value={f.password} onChange={set('password')} aria-describedby="pw-help" />{isReg && <span id="pw-help" className="text-xs opacity-70 block mt-1">At least 8 characters.</span>}</label>
        <button className="btn-primary w-full" disabled={busy} aria-busy={busy}>{busy && <BusyMark />}{busy ? 'Please wait' : isReg ? 'Create account' : 'Sign in'}</button>
        <p className="mt-6 text-sm">{isReg ? <>Already registered? <Link className="link-u" to="/login">Sign in</Link></> : <>New here? <Link className="link-u" to="/register">Create an account</Link></>}</p>
      </form>
    </div>
  );
}
