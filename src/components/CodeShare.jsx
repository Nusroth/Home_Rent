import { useState } from 'react';
import { Copy, MessageSquareText, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { Button, useToast } from './ui';

// Shows a tenant's login code with ways to send it.
export default function CodeShare({ tenant, onChanged }) {
  const toast = useToast();
  const [code, setCode] = useState(tenant.login_code);
  const [busy, setBusy] = useState(false);
  const site = window.location.origin;
  const message = `Hello ${tenant.name}, your HRMS login code is ${code}. Log in at ${site}/login and choose "Tenant".`;
  const phone = (tenant.phone || '').replace(/[^\d+]/g, '');
  // wa.me needs the full number with country code: 01711… becomes 8801711…
  let waNumber = phone.replace('+', '');
  if (/^0\d{10}$/.test(waNumber)) waNumber = `88${waNumber}`;
  const wa = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
  const sms = `sms:${phone}?&body=${encodeURIComponent(message)}`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(message); toast('Login message copied'); } catch { toast('Copy is blocked in this browser', 'error'); }
  };
  const regenerate = async () => {
    setBusy(true);
    try { const r = await api(`/tenants/${tenant.id}/code`, { method: 'POST' }); setCode(r.login_code); toast('New code created. The old one no longer works.'); onChanged?.(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="rounded-xl bg-ink p-4 text-white">
      <p className="text-[13px] text-white/60">Login code</p>
      <p className="num font-display text-[34px] leading-tight font-bold tracking-[0.18em] text-marigold">{code}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-9 items-center justify-center gap-2 rounded-[10px] bg-white/10 text-[14px] hover:bg-white/15"><MessageSquareText size={16} aria-hidden="true" />WhatsApp</a>
        <a href={sms} className="flex h-9 items-center justify-center gap-2 rounded-[10px] bg-white/10 text-[14px] hover:bg-white/15"><MessageSquareText size={16} aria-hidden="true" />SMS</a>
        <button onClick={copy} className="flex h-9 items-center justify-center gap-2 rounded-[10px] bg-white/10 text-[14px] hover:bg-white/15"><Copy size={16} aria-hidden="true" />Copy message</button>
        <Button variant="ghost" size="sm" className="h-9 !text-white hover:!bg-white/15" loading={busy} onClick={regenerate}><RefreshCw size={16} aria-hidden="true" />New code</Button>
      </div>
    </div>
  );
}
