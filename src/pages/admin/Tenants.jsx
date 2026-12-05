import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, FileText, Phone } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { openProtected } from '../../lib/api';
import { taka, monthLabel, dateLabel, billState, sizeLabel } from '../../lib/format';
import { Avatar, Badge, BILL_BADGE, Empty, ErrorBox, Loading, PageHeader, Sheet, useToast } from '../../components/ui';
import CodeShare from '../../components/CodeShare';

function TenantSheet({ id, onClose, onChanged }) {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(`/tenants/${id}`);
  return (
    <Sheet open onClose={onClose} title={data?.tenant.name || 'Tenant'} wide>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} onRetry={reload} />}
      {data && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={data.tenant.name} size={52} />
            <div>
              <p className="font-display text-[20px] font-bold">Flat {data.tenant.flat_name}</p>
              <p className="text-ink-2">{data.tenant.phone}{data.tenant.email ? ` · ${data.tenant.email}` : ''}</p>
              {data.tenant.move_in && <p className="text-[13.5px] text-muted">Moved in {dateLabel(data.tenant.move_in)}</p>}
            </div>
            {data.tenant.phone && <a href={`tel:${data.tenant.phone.replace(/\s/g, '')}`} className="ml-auto inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 font-medium hover:bg-mist/50"><Phone size={16} aria-hidden="true" />Call</a>}
          </div>

          <CodeShare tenant={data.tenant} onChanged={() => { reload(); onChanged(); }} />

          <section>
            <h3 className="mb-2 text-[17px] font-bold">Bills</h3>
            {data.bills.length === 0 ? <p className="text-muted">No bills yet.</p> : (
              <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
                {data.bills.map((b) => {
                  const [tone, label] = BILL_BADGE[billState(b)];
                  return (
                    <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <span>{monthLabel(b.month)}</span>
                      <span className="flex items-center gap-3">
                        <span className="num font-medium">{taka(b.total)}</span>
                        <Badge tone={tone}>{label}</Badge>
                        {b.payment_id && <Link to={`/receipt/${b.payment_id}`} className="text-[14px] font-medium text-jade hover:underline">Receipt</Link>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-[17px] font-bold">Documents</h3>
            {data.documents.length === 0 ? <p className="text-muted">This tenant hasn't uploaded any documents.</p> : (
              <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
                {data.documents.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="flex min-w-0 items-center gap-3"><FileText size={18} className="shrink-0 text-ink-2" aria-hidden="true" /><span className="truncate">{d.name}</span></span>
                    <span className="flex shrink-0 items-center gap-3 text-[13.5px] text-muted">{sizeLabel(d.size)}
                      <button className="font-medium text-jade hover:underline" onClick={() => openProtected(`/files/${d.id}`).catch((e) => toast(e.message, 'error'))}>Open</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Sheet>
  );
}

export default function Tenants() {
  const { data, error, loading, reload } = useApi('/tenants');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const term = q.trim().toLowerCase();
  const rows = data.filter((t) => !term || [t.name, t.phone, t.flat_name, t.email].some((v) => (v || '').toLowerCase().includes(term)));

  return (
    <>
      <PageHeader title="Tenants" sub={`${data.length} people living in the building`} />
      <div className="relative mb-4 max-w-md">
        <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input className="field pl-10" placeholder="Search by name, phone or flat" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tenants" />
      </div>
      {data.length === 0 ? (
        <div className="card"><Empty icon={Users} title="No tenants yet" text="Add a tenant from the Flats page. They get a login code to see bills and send repair requests." action={<Link to="/admin/flats" className="font-medium text-jade hover:underline">Go to Flats</Link>} /></div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((t) => (
            <li key={t.id}>
              <button onClick={() => setOpen(t.id)} className="card flex w-full items-center gap-3 p-4 text-left transition hover:border-ink-2/40">
                <Avatar name={t.name} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{t.name}</span>
                  <span className="block truncate text-[13.5px] text-muted">Flat {t.flat_name} · {t.phone}</span>
                </span>
                {t.due > 0 ? <Badge tone="due">{taka(t.due)} due</Badge> : <Badge tone="paid">Clear</Badge>}
              </button>
            </li>
          ))}
          {rows.length === 0 && <li className="text-muted">No tenant matches “{q}”.</li>}
        </ul>
      )}
      {open && <TenantSheet id={open} onClose={() => setOpen(null)} onChanged={reload} />}
    </>
  );
}
