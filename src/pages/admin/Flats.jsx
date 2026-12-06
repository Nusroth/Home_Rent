import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, UserPlus, LayoutGrid, List } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { taka } from '../../lib/format';
import { Badge, Button, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Sheet, cx, useToast } from '../../components/ui';
import BuildingBoard, { Legend, flatState } from '../../components/BuildingBoard';
import CodeShare from '../../components/CodeShare';

const CHARGES = [['rent', 'Base rent'], ['maintenance', 'Maintenance'], ['service', 'Service charge'], ['elevator', 'Elevator'], ['security', 'Security'], ['society', 'Society fee']];
const STATE_BADGE = { paid: ['paid', 'Paid'], due: ['due', 'Bill due'], cash: ['cash', 'Cash requested'], overdue: ['overdue', 'Overdue'], vacant: ['neutral', 'Vacant'], repair: ['neutral', 'Under repair'] };
const blank = { name: '', number: '', floor: 1, area: '', bedrooms: '', status: 'available', rent: '', maintenance: '', service: '', elevator: '', security: '', society: '' };
const total = (f) => CHARGES.reduce((s, [k]) => s + (Number(f[k]) || 0), 0);

function FlatForm({ initial, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(initial?.id ? { ...blank, ...initial } : blank);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim() || !String(f.number).trim()) return setErr('Flat name and number are required');
    setBusy(true); setErr('');
    try {
      const saved = await api(initial?.id ? `/flats/${initial.id}` : '/flats', { method: initial?.id ? 'PUT' : 'POST', body: f });
      toast(initial?.id ? `Flat ${saved.name} updated` : `Flat ${saved.name} added`);
      onSaved(saved);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title={initial?.id ? `Edit flat ${initial.name}` : 'Add a flat'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy}>{initial?.id ? 'Save changes' : 'Add flat'}</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Flat name"><input className="field" value={f.name} onChange={set('name')} placeholder="3A" /></Field>
          <Field label="Flat number"><input className="field" value={f.number} onChange={set('number')} placeholder="301" /></Field>
          <Field label="Floor"><input className="field" type="number" min="0" value={f.floor} onChange={set('floor')} /></Field>
          <Field label="Status">
            <select className="field" value={f.status} onChange={set('status')} disabled={!!initial?.tenant_id}>
              <option value="available">Available</option><option value="booked">Booked</option><option value="repair">Under repair</option>
            </select>
          </Field>
          <Field label="Size (sq ft)"><input className="field" type="number" min="0" value={f.area ?? ''} onChange={set('area')} /></Field>
          <Field label="Bedrooms"><input className="field" type="number" min="0" value={f.bedrooms ?? ''} onChange={set('bedrooms')} /></Field>
        </div>
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-[14px] font-medium text-ink-2">Monthly charges (৳)</legend>
          <div className="grid grid-cols-2 gap-3">
            {CHARGES.map(([k, label]) => <Field key={k} label={label}><input className="field num" type="number" min="0" value={f[k] ?? ''} onChange={set(k)} /></Field>)}
          </div>
          <p className="mt-3 flex justify-between border-t border-line pt-3 font-medium"><span>Monthly bill</span><span className="num">{taka(total(f))}</span></p>
        </fieldset>
        {err && <p className="text-[14px] text-brick" role="alert">{err}</p>}
      </div>
    </Sheet>
  );
}

function AssignForm({ flat, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', phone: '', email: '', move_in: new Date().toLocaleDateString('en-CA') });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.phone.trim()) return setErr('Name and phone are required');
    setBusy(true); setErr('');
    try { const u = await api(`/flats/${flat.id}/tenant`, { method: 'POST', body: f }); toast(`${u.name} added to flat ${flat.name}`); onDone(); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <p className="font-medium">Add a tenant</p>
      <Field label="Full name"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone"><input className="field" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+880 17XX XXXXXX" /></Field>
        <Field label="Move-in date"><input className="field" type="date" value={f.move_in} onChange={(e) => setF({ ...f, move_in: e.target.value })} /></Field>
      </div>
      <Field label="Email (optional)"><input className="field" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      {err && <p className="text-[14px] text-brick" role="alert">{err}</p>}
      <Button type="submit" className="w-full" loading={busy}><UserPlus size={17} aria-hidden="true" />Add tenant and create login code</Button>
    </form>
  );
}

function FlatSheet({ flat, onClose, onEdit, reload }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const st = flatState(flat);
  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast(msg); setConfirm(null); reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title={`Flat ${flat.name}`}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={STATE_BADGE[st][0]}>{STATE_BADGE[st][1]}</Badge>
          <span className="text-muted">No. {flat.number} · Floor {flat.floor}{flat.area ? ` · ${flat.area} sq ft` : ''}{flat.bedrooms ? ` · ${flat.bedrooms} beds` : ''}</span>
        </div>

        <section className="rounded-xl border border-line bg-surface">
          <ul className="divide-y divide-line text-[14.5px]">
            {CHARGES.filter(([k]) => flat[k] > 0).map(([k, label]) => <li key={k} className="flex justify-between px-4 py-2.5"><span className="text-ink-2">{label}</span><span className="num">{taka(flat[k])}</span></li>)}
          </ul>
          <p className="flex justify-between border-t border-line px-4 py-3 font-display text-[17px] font-bold"><span>Monthly bill</span><span className="num">{taka(total(flat))}</span></p>
        </section>

        {flat.tenant_id ? (
          <section className="space-y-3">
            <div className="rounded-xl border border-line bg-surface p-4">
              <p className="text-[13.5px] text-muted">Tenant</p>
              <p className="font-display text-[19px] font-bold">{flat.tenant_name}</p>
              <p className="text-ink-2">{flat.tenant_phone}</p>
            </div>
            <CodeShare tenant={{ id: flat.tenant_id, name: flat.tenant_name, phone: flat.tenant_phone, login_code: flat.login_code }} onChanged={reload} />
            <Button variant="danger" className="w-full" onClick={() => setConfirm('moveout')}>Move tenant out</Button>
          </section>
        ) : flat.status === 'repair' ? (
          <p className="rounded-xl bg-mist p-4 text-ink-2">This flat is under repair. Change its status to Available to add a tenant.</p>
        ) : (
          <AssignForm flat={flat} onDone={reload} />
        )}

        <div className="flex gap-2 border-t border-line pt-4">
          <Button variant="secondary" className="flex-1" onClick={onEdit}><Pencil size={16} aria-hidden="true" />Edit flat</Button>
          {!flat.tenant_id && <Button variant="danger" onClick={() => setConfirm('delete')}><Trash2 size={16} aria-hidden="true" />Delete</Button>}
        </div>
      </div>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm === 'delete' ? `Delete flat ${flat.name}?` : `Move ${flat.tenant_name} out?`}
        footer={<>
          <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
          {confirm === 'delete'
            ? <Button variant="danger" loading={busy} onClick={() => run(() => api(`/flats/${flat.id}`, { method: 'DELETE' }).then(onClose), `Flat ${flat.name} deleted`)}>Delete flat</Button>
            : <Button variant="danger" loading={busy} onClick={() => run(() => api(`/flats/${flat.id}/tenant`, { method: 'DELETE' }), `${flat.tenant_name} moved out`)}>Move out</Button>}
        </>}>
        <p className="text-ink-2">{confirm === 'delete'
          ? 'Its bills will be deleted too. This cannot be undone.'
          : 'Their login code stops working and the flat becomes available. Their past bills and receipts are kept.'}</p>
      </Modal>
    </Sheet>
  );
}

export default function Flats() {
  const { data, error, loading, reload } = useApi('/flats');
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState('board');
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('all');
  const selId = Number(params.get('flat')) || null;
  const selected = useMemo(() => data?.find((f) => f.id === selId) || null, [data, selId]);
  const select = (f) => setParams(f ? { flat: String(f.id) } : {});
  // drop a selection that points to a flat that no longer exists (wait for reloads to finish first)
  useEffect(() => { if (selId && data && !loading && !selected) setParams({}); }, [selId, data, loading, selected, setParams]);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const rows = data.filter((f) => filter === 'all' || flatState(f) === filter);

  return (
    <>
      <PageHeader title="Flats" sub={`${data.length} flats · ${data.filter((f) => f.tenant_id).length} occupied`}
        actions={<Button onClick={() => setEditing({})}><Plus size={17} aria-hidden="true" />Add flat</Button>} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-mist p-1">
          {[['board', 'Building', LayoutGrid], ['list', 'List', List]].map(([k, label, Icon]) => (
            <button key={k} onClick={() => setView(k)} className={cx('flex h-9 items-center gap-2 rounded-[9px] px-3 text-[14px] font-medium', view === k ? 'bg-surface shadow-sm' : 'text-ink-2')} aria-pressed={view === k}>
              <Icon size={16} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        {view === 'list' && (
          <select className="field h-10 w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter flats">
            <option value="all">All flats</option><option value="vacant">Vacant</option><option value="due">Bill due</option><option value="overdue">Overdue</option><option value="paid">Paid</option><option value="repair">Under repair</option>
          </select>
        )}
      </div>

      {data.length === 0 ? (
        <div className="card"><Empty icon={LayoutGrid} title="Add your first flat" text="Add each flat with its rent and charges. Then you can add tenants and generate monthly bills." action={<Button onClick={() => setEditing({})}><Plus size={17} aria-hidden="true" />Add flat</Button>} /></div>
      ) : view === 'board' ? (
        <div className="card p-5 sm:p-8">
          <BuildingBoard flats={data} onSelect={select} selectedId={selId} />
          <div className="mt-6 flex justify-center"><Legend /></div>
          <p className="mt-3 text-center text-[13.5px] text-muted">Select a flat to see its charges, tenant and login code.</p>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[680px] text-[14.5px]">
            <thead><tr className="border-b border-line text-left text-[13px] text-muted">
              {['Flat', 'Floor', 'Tenant', 'Monthly bill', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.map((f) => {
                const st = flatState(f);
                return (
                  <tr key={f.id} className="cursor-pointer border-b border-line/70 hover:bg-paper" onClick={() => select(f)}>
                    <td className="px-4 py-3"><span className="font-display font-bold">{f.name}</span> <span className="text-muted">#{f.number}</span></td>
                    <td className="px-4 py-3">{f.floor}</td>
                    <td className="px-4 py-3">{f.tenant_name || <span className="text-muted">None</span>}</td>
                    <td className="num px-4 py-3">{taka(total(f))}</td>
                    <td className="px-4 py-3"><Badge tone={STATE_BADGE[st][0]}>{STATE_BADGE[st][1]}</Badge></td>
                    <td className="px-4 py-3 text-right"><span className="text-[14px] font-medium text-jade">Open</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="p-6 text-center text-muted">No flats match this filter.</p>}
        </div>
      )}

      {selected && !editing && <FlatSheet flat={selected} onClose={() => select(null)} onEdit={() => setEditing(selected)} reload={reload} />}
      {editing && <FlatForm initial={editing} onClose={() => setEditing(null)} onSaved={(f) => { setEditing(null); reload(); select(f); }} />}
    </>
  );
}
