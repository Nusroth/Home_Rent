import { Link, useNavigate } from 'react-router-dom';
import { ReceiptText, Megaphone, Wrench, Banknote, UserPlus, Building2 } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../../lib/auth';
import { taka, monthLabel, ago } from '../../lib/format';
import { Button, ErrorBox, Loading, PageHeader, Stat } from '../../components/ui';
import BuildingBoard, { Legend } from '../../components/BuildingBoard';

const ICON = { payment: Banknote, maintenance: Wrench, tenant: UserPlus, bill: ReceiptText, flat: Building2 };

export default function Overview() {
  const { user } = useAuth();
  const nav = useNavigate();
  const sum = useApi('/summary');
  const flats = useApi('/flats');
  if ((sum.loading && !sum.data) || (flats.loading && !flats.data)) return <Loading />;
  if (sum.error || flats.error) return <ErrorBox error={sum.error || flats.error} onRetry={() => { sum.reload(); flats.reload(); }} />;
  const s = sum.data;
  const pct = s.bills.billed ? Math.round((s.bills.collected / s.bills.billed) * 100) : 0;
  const hour = new Date().getHours();

  return (
    <>
      <PageHeader
        title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`}
        sub={`Here's ${monthLabel(s.month)} so far.`}
        actions={<>
          <Button variant="secondary" onClick={() => nav('/admin/notices')}><Megaphone size={17} aria-hidden="true" />Send notice</Button>
          <Button onClick={() => nav('/admin/billing')}><ReceiptText size={17} aria-hidden="true" />{s.bills.bill_count ? 'Open billing' : 'Generate this month\'s bills'}</Button>
        </>}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Collected this month" value={taka(s.bills.collected)} note={s.bills.bill_count ? `${pct}% of ${taka(s.bills.billed)} billed` : 'No bills generated yet'} tone="jade" />
        <Stat label="Still to collect" value={taka(s.bills.billed - s.bills.collected)} note={`${s.bills.unpaid_count} unpaid${s.bills.cash_requests ? `, ${s.bills.cash_requests} paying cash` : ''}`} tone="marigold" />
        <Stat label="Overdue" value={taka(s.overdue.amount)} note={s.overdue.n ? `${s.overdue.n} ${s.overdue.n === 1 ? 'bill' : 'bills'} past the due date` : 'Nothing overdue'} tone={s.overdue.n ? 'brick' : undefined} />
        <Stat label="Occupancy" value={`${s.flats.occupied}/${s.flats.total}`} note={`${s.flats.total - s.flats.occupied - s.flats.repair} vacant, ${s.flats.repair} under repair`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <section className="card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[20px] font-bold">The building today</h2>
            <Link to="/admin/flats" className="text-[14px] font-medium text-jade hover:underline">Manage flats</Link>
          </div>
          <BuildingBoard flats={flats.data} onSelect={(f) => nav(`/admin/flats?flat=${f.id}`)} />
          <div className="mt-5"><Legend /></div>
        </section>

        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[20px] font-bold">Repairs</h2>
              <Link to="/admin/maintenance" className="text-[14px] font-medium text-jade hover:underline">See all</Link>
            </div>
            <p className="mt-2 text-muted">
              <span className="num font-display text-[28px] font-bold text-ink">{s.maintenance.open}</span> open
              {s.maintenance.urgent > 0 && <span className="ml-2 rounded-full bg-brick-soft px-2.5 py-0.5 text-[13px] font-medium text-brick">{s.maintenance.urgent} urgent</span>}
            </p>
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="text-[20px] font-bold">Recent activity</h2>
            {s.activity.length === 0 ? <p className="mt-3 text-muted">Nothing yet. Activity shows up here as tenants pay and send requests.</p> : (
              <ul className="mt-3 divide-y divide-line">
                {s.activity.map((a) => {
                  const Icon = ICON[a.kind] || ReceiptText;
                  return (
                    <li key={a.id} className="flex items-start gap-3 py-3">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mist text-ink-2"><Icon size={16} aria-hidden="true" /></span>
                      <div className="min-w-0"><p className="text-[14.5px]">{a.text}</p><p className="text-[13px] text-muted">{ago(a.created_at)}</p></div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
