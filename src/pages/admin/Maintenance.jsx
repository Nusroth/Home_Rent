import { useEffect, useState } from 'react';
import { Wrench, ImageIcon, Phone } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api, protectedUrl } from '../../lib/api';
import { ago, dateLabel } from '../../lib/format';
import { Badge, Button, ErrorBox, Field, Loading, PageHeader, Sheet, cx, useToast } from '../../components/ui';

const COLS = [['received', 'New'], ['in_progress', 'In progress'], ['done', 'Done']];
const PRIORITY = { urgent: ['urgent', 'Urgent'], normal: ['neutral', 'Normal'], low: ['info', 'Low'] };

function RequestSheet({ req, onClose, onSaved }) {
  const toast = useToast();
  const [status, setStatus] = useState(req.status);
  const [note, setNote] = useState(req.admin_note || '');
  const [img, setImg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let url;
    if (req.image_id) protectedUrl(`/files/${req.image_id}`).then((u) => { url = u; setImg(u); }).catch(() => {});
    return () => url && URL.revokeObjectURL(url);
  }, [req.image_id]);
  const save = async () => {
    setBusy(true);
    try { await api(`/maintenance/${req.id}`, { method: 'PATCH', body: { status, admin_note: note } }); toast('Request updated. The tenant has been notified.'); onSaved(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title={req.title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy}>Save update</Button></>}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2"><Badge tone={PRIORITY[req.priority][0]}>{PRIORITY[req.priority][1]}</Badge><span className="text-muted">Flat {req.flat_name} · {dateLabel(req.created_at, true)}</span></div>
        <p className="whitespace-pre-line">{req.description}</p>
        {req.image_id && (img ? <img src={img} alt={`Photo attached to ${req.title}`} className="max-h-72 w-full rounded-xl border border-line object-cover" /> : <p className="flex items-center gap-2 text-muted"><ImageIcon size={17} aria-hidden="true" />Loading photo…</p>)}
        <div className="flex items-center justify-between rounded-xl border border-line bg-surface p-4">
          <div><p className="font-medium">{req.tenant_name}</p><p className="text-ink-2">{req.tenant_phone}</p></div>
          {req.tenant_phone && <a href={`tel:${req.tenant_phone.replace(/\s/g, '')}`} className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-line px-3 font-medium hover:bg-mist/50"><Phone size={15} aria-hidden="true" />Call</a>}
        </div>
        <Field label="Status" group>
          <div className="grid grid-cols-3 gap-2">
            {COLS.map(([k, l]) => <button key={k} type="button" onClick={() => setStatus(k)} className={cx('h-10 rounded-[10px] border text-[14px] font-medium', status === k ? 'border-jade bg-jade-soft text-jade-dark' : 'border-line bg-surface text-ink-2')} aria-pressed={status === k}>{l}</button>)}
          </div>
        </Field>
        <Field label="Note for the tenant" hint="They see this with the status update."><textarea className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Plumber will come on Saturday at 11 am" /></Field>
      </div>
    </Sheet>
  );
}

export default function Maintenance() {
  const { data, error, loading, reload } = useApi('/maintenance');
  const [open, setOpen] = useState(null);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="Maintenance" sub="Repair requests from tenants. Urgent ones are listed first." />
      <div className="grid gap-4 lg:grid-cols-3">
        {COLS.map(([k, label]) => {
          const items = data.filter((r) => r.status === k);
          return (
            <section key={k} className="rounded-2xl bg-mist/70 p-3">
              <h2 className="flex items-center justify-between px-1 pb-3 text-[16px] font-bold">{label}<span className="num rounded-full bg-surface px-2 text-[13px] font-medium text-ink-2">{items.length}</span></h2>
              <ul className="space-y-2">
                {items.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => setOpen(r)} className={cx('card w-full p-4 text-left transition hover:border-ink-2/40', r.priority === 'urgent' && r.status !== 'done' && 'border-l-4 border-l-brick')}>
                      <span className="flex items-start justify-between gap-2"><span className="font-medium">{r.title}</span>{r.image_id && <ImageIcon size={16} className="mt-1 shrink-0 text-muted" aria-label="Has photo" />}</span>
                      <span className="mt-1 line-clamp-2 block text-[14px] text-ink-2">{r.description}</span>
                      <span className="mt-2 flex items-center justify-between text-[13px] text-muted"><span>Flat {r.flat_name}</span><span>{ago(r.created_at)}</span></span>
                    </button>
                  </li>
                ))}
                {items.length === 0 && <li className="flex flex-col items-center gap-2 px-2 py-8 text-center text-[14px] text-muted"><Wrench size={20} aria-hidden="true" />{k === 'done' ? 'Finished requests appear here.' : 'Nothing here.'}</li>}
              </ul>
            </section>
          );
        })}
      </div>
      {open && <RequestSheet req={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload(); }} />}
    </>
  );
}
