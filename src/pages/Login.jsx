import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, Mail } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button, Field, cx } from '../components/ui';
import Logo from '../components/Logo';

const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO !== 'false';

// value is always 6 characters; an empty slot is a space
function CodeBoxes({ value, onChange }) {
  const refs = useRef([]);
  const digits = value.split('');
  const set = (i, d) => { const next = digits.slice(); next[i] = d; onChange(next.join('')); };
  const fill = (text, from) => {
    const t = text.replace(/\D/g, '').slice(0, 6 - from);
    if (!t) return;
    const next = digits.slice();
    t.split('').forEach((d, k) => { next[from + k] = d; });
    onChange(next.join(''));
    refs.current[Math.min(5, from + t.length)]?.focus();
  };
  return (
    <div className="flex gap-2">
      {digits.map((d, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${i + 1}`}
          className="field num h-14 w-full px-0 text-center font-display text-[22px] font-bold" value={d.trim()}
          onPaste={(e) => { e.preventDefault(); fill(e.clipboardData.getData('text'), i); }}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '');
            if (v.length > 1) return fill(v, i); // autofill or fast typing
            set(i, v || ' ');
            if (v) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d.trim() && i > 0) { e.preventDefault(); set(i - 1, ' '); refs.current[i - 1]?.focus(); }
            if (e.key === 'ArrowLeft') refs.current[i - 1]?.focus();
            if (e.key === 'ArrowRight') refs.current[i + 1]?.focus();
          }} />
      ))}
    </div>
  );
}

function Skyline() {
  // decorative: a block of flats with lit windows
  const lit = [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1];
  return (
    <svg viewBox="0 0 420 300" className="w-full max-w-[440px]" aria-hidden="true">
      <rect x="40" y="70" width="150" height="230" rx="4" fill="#1C3A33" />
      <rect x="210" y="30" width="170" height="270" rx="4" fill="#24463E" />
      <rect x="200" y="22" width="190" height="12" rx="3" fill="#34514A" />
      {Array.from({ length: 6 }).map((_, r) => Array.from({ length: 3 }).map((__, c) => (
        <rect key={`a${r}${c}`} x={228 + c * 50} y={50 + r * 40} width="34" height="24" rx="3" fill={lit[(r * 3 + c) % 18] ? '#E3A33B' : '#34514A'} opacity={lit[(r * 3 + c) % 18] ? 0.95 : 1} />
      )))}
      {Array.from({ length: 5 }).map((_, r) => Array.from({ length: 2 }).map((__, c) => (
        <rect key={`b${r}${c}`} x={62 + c * 60} y={92 + r * 40} width="44" height="22" rx="3" fill={lit[(r * 2 + c + 5) % 18] ? '#F2F4F1' : '#34514A'} opacity=".85" />
      )))}
      <rect x="0" y="296" width="420" height="4" fill="#34514A" />
      <circle cx="95" cy="36" r="16" fill="#E3A33B" opacity=".9" />
    </svg>
  );
}

export default function Login() {
  const { user, signIn } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('      ');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/tenant'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'admin' && (!email || !password)) return setError('Enter your email and password');
    if (mode === 'tenant' && !/^\d{6}$/.test(code)) return setError('Enter all 6 digits of your login code');
    setBusy(true);
    try {
      await signIn(mode === 'admin' ? '/auth/login' : '/auth/tenant-login', mode === 'admin' ? { email, password } : { code });
      nav(mode === 'admin' ? '/admin' : '/tenant', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex">
        <Logo light />
        <div>
          <h1 className="max-w-[13ch] text-[46px] leading-[1.04] font-bold text-white">Every flat, bill and repair in one place.</h1>
          <p className="mt-4 max-w-md text-[17px] text-white/70">Generate monthly bills, see who has paid at a glance, and keep tenants updated without a single phone call.</p>
        </div>
        <Skyline />
      </section>

      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h2 className="text-[30px] font-bold">Welcome back</h2>
          <p className="mt-1 text-muted">Log in to your rent portal.</p>

          <div className="mt-6 grid grid-cols-2 rounded-xl bg-mist p-1" role="tablist">
            {[['admin', 'Property manager', Mail], ['tenant', 'Tenant', KeyRound]].map(([k, label, Icon]) => (
              <button key={k} role="tab" aria-selected={mode === k} type="button" onClick={() => { setMode(k); setError(''); }}
                className={cx('flex h-10 items-center justify-center gap-2 rounded-[9px] text-[14.5px] font-medium transition', mode === k ? 'bg-surface text-ink shadow-sm' : 'text-ink-2')}>
                <Icon size={16} aria-hidden="true" />{label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {mode === 'admin' ? (<>
              <Field label="Email"><input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
              <Field label="Password"><input className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            </>) : (
              <Field label="Login code" group hint="Your property manager gives you this 6-digit code.">
                <CodeBoxes value={code} onChange={setCode} />
              </Field>
            )}
            {error && <p className="rounded-lg bg-brick-soft px-3 py-2 text-[14px] text-brick" role="alert">{error}</p>}
            <Button type="submit" size="lg" className="w-full" loading={busy}>Log in</Button>
          </form>

          {mode === 'admin' ? (
            <p className="mt-5 text-center text-[14px] text-muted">New property manager? <Link to="/register" className="font-medium text-jade hover:underline">Create an account</Link></p>
          ) : (
            <p className="mt-5 text-center text-[14px] text-muted">Lost your code? Ask your property manager to send a new one.</p>
          )}

          {SHOW_DEMO && (
            <div className="mt-8 rounded-xl border border-dashed border-line p-4 text-[13.5px] text-ink-2">
              <p className="font-medium text-ink">Demo accounts</p>
              <p className="mt-1">Manager: admin@hrms.com, password admin123</p>
              <p>Tenant: code 123456</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
