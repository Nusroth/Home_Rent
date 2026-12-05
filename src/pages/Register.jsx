import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Button, Field } from '../components/ui';
import Logo from '../components/Logo';

export default function Register() {
  const { signIn } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '', signup_key: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!f.name || !f.email || !f.password || !f.signup_key) return setError('Fill in every field marked as required');
    if (f.password.length < 8) return setError('Use at least 8 characters for the password');
    if (f.password !== f.confirm) return setError('The two passwords do not match');
    setBusy(true);
    try {
      const { confirm, ...body } = f; // eslint-disable-line no-unused-vars
      await signIn('/auth/register', body);
      nav('/admin', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-10">
      <div className="w-full max-w-[440px]">
        <Logo />
        <h1 className="mt-8 text-[30px] font-bold">Create a manager account</h1>
        <p className="mt-1 text-muted">Tenants don't register here. You add them from the Flats page and they log in with a code.</p>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Full name (required)"><input className="field" value={f.name} onChange={set('name')} autoComplete="name" /></Field>
          <Field label="Email (required)"><input className="field" type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
          <Field label="Phone"><input className="field" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="+880 17XX XXXXXX" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Password (required)"><input className="field" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
            <Field label="Confirm password"><input className="field" type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></Field>
          </div>
          <Field label="Signup key (required)" hint="The owner of this HRMS sets this key on the server, so strangers can't create manager accounts.">
            <input className="field" value={f.signup_key} onChange={set('signup_key')} />
          </Field>
          {error && <p className="rounded-lg bg-brick-soft px-3 py-2 text-[14px] text-brick" role="alert">{error}</p>}
          <Button type="submit" size="lg" className="w-full" loading={busy}>Create account</Button>
        </form>
        <p className="mt-5 text-center text-[14px] text-muted">Already have an account? <Link to="/login" className="font-medium text-jade hover:underline">Log in</Link></p>
      </div>
    </div>
  );
}
