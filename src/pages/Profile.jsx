import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { dateLabel, taka } from '../lib/format';
import { Avatar, Button, Field, PageHeader, useToast } from '../components/ui';

export default function Profile() {
  const { user, flat, setUser } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ name: user.name || '', email: user.email || '', phone: user.phone || '' });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState({});

  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setErr({ profile: 'Enter your name' });
    setBusy('profile'); setErr({});
    try { const { user: u } = await api('/me', { method: 'PUT', body: f }); setUser({ ...user, ...u }); toast('Profile saved'); }
    catch (e2) { setErr({ profile: e2.message }); } finally { setBusy(''); }
  };
  const changePw = async (e) => {
    e.preventDefault();
    if (pw.next.length < 8) return setErr({ pw: 'Use at least 8 characters for the new password' });
    if (pw.next !== pw.confirm) return setErr({ pw: 'The new passwords do not match' });
    setBusy('pw'); setErr({});
    try { await api('/me/password', { method: 'PUT', body: { current: pw.current, next: pw.next } }); setPw({ current: '', next: '', confirm: '' }); toast('Password changed'); }
    catch (e2) { setErr({ pw: e2.message }); } finally { setBusy(''); }
  };

  return (
    <>
      <PageHeader title="Profile" sub="Your contact details" />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <form onSubmit={save} className="card space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-4"><Avatar name={f.name || user.name} size={56} /><div><p className="font-display text-[20px] font-bold">{user.name}</p><p className="text-muted">{user.role === 'admin' ? 'Property manager' : 'Tenant'}</p></div></div>
            <Field label="Full name"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Email"><input className="field" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
              <Field label="Phone"><input className="field" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            </div>
            {err.profile && <p className="text-[14px] text-brick" role="alert">{err.profile}</p>}
            <div className="flex justify-end"><Button type="submit" loading={busy === 'profile'}>Save changes</Button></div>
          </form>

          {user.role === 'admin' && (
            <form onSubmit={changePw} className="card space-y-4 p-5 sm:p-6">
              <h2 className="text-[20px] font-bold">Change password</h2>
              <Field label="Current password"><input className="field" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password"><input className="field" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
                <Field label="Confirm new password"><input className="field" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
              </div>
              {err.pw && <p className="text-[14px] text-brick" role="alert">{err.pw}</p>}
              <div className="flex justify-end"><Button type="submit" variant="dark" loading={busy === 'pw'}>Change password</Button></div>
            </form>
          )}
        </div>

        {flat && (
          <aside className="card h-fit p-5">
            <p className="text-[13.5px] text-muted">Your flat</p>
            <p className="font-display text-[34px] leading-tight font-bold">{flat.name}</p>
            <dl className="mt-3 space-y-2 text-[14.5px]">
              <div className="flex justify-between"><dt className="text-muted">Flat number</dt><dd>{flat.number}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Floor</dt><dd>{flat.floor}</dd></div>
              {flat.area && <div className="flex justify-between"><dt className="text-muted">Size</dt><dd>{flat.area} sq ft</dd></div>}
              {flat.bedrooms && <div className="flex justify-between"><dt className="text-muted">Bedrooms</dt><dd>{flat.bedrooms}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Base rent</dt><dd className="num">{taka(flat.rent)}</dd></div>
              {user.move_in && <div className="flex justify-between"><dt className="text-muted">Moved in</dt><dd>{dateLabel(user.move_in)}</dd></div>}
            </dl>
            <p className="mt-4 text-[13px] text-muted">You sign in with your login code. If someone else knows it, ask your property manager for a new one.</p>
          </aside>
        )}
      </div>
    </>
  );
}
