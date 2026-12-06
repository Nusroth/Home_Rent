import { useState } from 'react';
import { Megaphone, Trash2 } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { ago } from '../../lib/format';
import { Badge, Button, Empty, ErrorBox, Field, Loading, PageHeader, useToast } from '../../components/ui';

export const TYPE = { notice: ['neutral', 'Notice'], bill: ['due', 'Bill'], maintenance: ['info', 'Repair'], custom: ['neutral', 'Message'] };
const TEMPLATES = {
  bill: ['Rent reminder', 'This month\'s bill is ready in your portal. Please pay by the 10th.'],
  notice: ['Building notice', ''],
  maintenance: ['Maintenance work', 'Maintenance work is planned on '],
  custom: ['', ''],
};

export default function Notices() {
  const toast = useToast();
  const list = useApi('/notifications');
  const flats = useApi('/flats');
  const [f, setF] = useState({ type: 'notice', title: '', message: '', flat_id: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const pickType = (type) => {
    const [title, message] = TEMPLATES[type];
    setF((x) => ({ ...x, type, title: x.title || title, message: x.message || message }));
  };
  const send = async (e) => {
    e.preventDefault();
    if (!f.title.trim() || !f.message.trim()) return setErr('Add a title and a message');
    setBusy(true); setErr('');
    try {
      await api('/notifications', { method: 'POST', body: { ...f, flat_id: f.flat_id || null } });
      toast(f.flat_id ? 'Notice sent to the flat' : 'Notice sent to every tenant');
      setF({ type: 'notice', title: '', message: '', flat_id: '' });
      list.reload();
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  const remove = async (id) => {
    try { await api(`/notifications/${id}`, { method: 'DELETE' }); list.reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="Notices" sub="Tell tenants about bills, repairs and building news" />
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <form onSubmit={send} className="card h-fit space-y-4 p-5 sm:p-6">
          <h2 className="text-[20px] font-bold">New notice</h2>
          <Field label="Type" group>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TYPE).map(([k, [, label]]) => (
                <button key={k} type="button" onClick={() => pickType(k)} aria-pressed={f.type === k}
                  className={`h-9 rounded-full border px-4 text-[14px] font-medium ${f.type === k ? 'border-jade bg-jade-soft text-jade-dark' : 'border-line bg-surface text-ink-2'}`}>{label}</button>
              ))}
            </div>
          </Field>
          <Field label="Send to">
            <select className="field" value={f.flat_id} onChange={(e) => setF({ ...f, flat_id: e.target.value })}>
              <option value="">All tenants</option>
              {(flats.data || []).filter((x) => x.tenant_id).map((x) => <option key={x.id} value={x.id}>Flat {x.name} · {x.tenant_name}</option>)}
            </select>
          </Field>
          <Field label="Title"><input className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Water supply off on Friday" /></Field>
          <Field label="Message"><textarea className="field" rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
          {err && <p className="text-[14px] text-brick" role="alert">{err}</p>}
          <Button type="submit" className="w-full" loading={busy}><Megaphone size={17} aria-hidden="true" />Send notice</Button>
        </form>

        <section>
          <h2 className="mb-3 text-[20px] font-bold">Sent</h2>
          {list.loading && !list.data ? <Loading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : list.data.length === 0 ? (
            <div className="card"><Empty icon={Megaphone} title="No notices sent yet" text="Notices you send show up here and in each tenant's portal." /></div>
          ) : (
            <ul className="space-y-3">
              {list.data.map((n) => (
                <li key={n.id} className="card p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><Badge tone={TYPE[n.type][0]}>{TYPE[n.type][1]}</Badge><span className="text-[13px] text-muted">{n.flat_name ? `Flat ${n.flat_name}` : 'All tenants'} · {ago(n.created_at)} · seen by {n.reads}</span></div>
                      <p className="mt-2 font-medium">{n.title}</p>
                      <p className="mt-1 whitespace-pre-line text-ink-2">{n.message}</p>
                    </div>
                    <button onClick={() => remove(n.id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-brick-soft hover:text-brick" aria-label={`Delete notice ${n.title}`}><Trash2 size={17} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
