import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, FolderOpen, ReceiptText, Megaphone } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../../lib/auth';
import { taka, monthLabel, dateLabel, billState, ago } from '../../lib/format';
import { Badge, BILL_BADGE, Button, ErrorBox, Loading, cx } from '../../components/ui';
import PayModal from '../../components/PayModal';

export default function TenantHome() {
  const { user, flat } = useAuth();
  const bills = useApi('/my/bills');
  const notes = useApi('/notifications');
  const reqs = useApi('/maintenance');
  const [paying, setPaying] = useState(null);
  if ((bills.loading && !bills.data) || (notes.loading && !notes.data)) return <Loading />;
  if (bills.error) return <ErrorBox error={bills.error} onRetry={bills.reload} />;

  const unpaid = bills.data.filter((b) => b.status !== 'paid');
  const owed = unpaid.reduce((s, b) => s + b.total, 0);
  const current = unpaid[unpaid.length - 1] || bills.data[0];
  const state = billState(current);
  const unread = (notes.data || []).filter((n) => !n.read);
  const open = (reqs.data || []).filter((r) => r.status !== 'done');

  return (
    <>
      <p className="text-muted">Flat {flat?.name}</p>
      <h1 className="text-[30px] leading-tight font-bold sm:text-[34px]">Hello, {user.name.split(' ')[0]}</h1>

      <section className={cx('mt-6 overflow-hidden rounded-2xl p-6 text-white sm:p-8', owed ? 'bg-ink' : 'bg-jade')}>
        {current ? (<>
          <p className="text-white/70">{owed ? (unpaid.length > 1 ? `${unpaid.length} bills to pay` : `${monthLabel(current.month)} bill`) : 'You are all paid up'}</p>
          <p className="num mt-1 font-display text-[44px] leading-none font-bold sm:text-[56px]">{taka(owed || current.total)}</p>
          <p className="mt-3 text-white/75">
            {owed ? (state === 'overdue' ? `Overdue since ${dateLabel(current.due_date)}` : state === 'cash' ? 'Waiting for your manager to collect the cash' : `Due by ${dateLabel(current.due_date)}`)
              : `Last paid ${dateLabel(current.paid_on || current.paid_at)}`}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {owed > 0 && unpaid.some((b) => b.status === 'unpaid') && <Button className="!bg-marigold !text-ink hover:!bg-[#efb453]" size="lg" onClick={() => setPaying(unpaid.find((b) => b.status === 'unpaid'))}>Pay now</Button>}
            <Link to="/tenant/bills" className="inline-flex h-12 items-center rounded-[10px] bg-white/10 px-5 font-medium hover:bg-white/15">See bill details</Link>
          </div>
        </>) : <p className="text-white/80">Your first bill will show here once your property manager creates it.</p>}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="card p-5 sm:p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-[20px] font-bold">Notices</h2><Link to="/tenant/notices" className="text-[14px] font-medium text-jade hover:underline">All notices</Link></div>
          {(notes.data || []).length === 0 ? <p className="mt-3 text-muted">No notices from your manager yet.</p> : (
            <ul className="mt-3 divide-y divide-line">
              {notes.data.slice(0, 4).map((n) => (
                <li key={n.id} className="py-3">
                  <p className="flex items-center gap-2 font-medium">{!n.read && <span className="h-2 w-2 rounded-full bg-marigold" aria-label="Unread" />}{n.title}</p>
                  <p className="line-clamp-2 text-[14.5px] text-ink-2">{n.message}</p>
                  <p className="text-[13px] text-muted">{ago(n.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="space-y-4">
          {[
            ['/tenant/requests', 'Report a repair', open.length ? `${open.length} open ${open.length === 1 ? 'request' : 'requests'}` : 'Leaks, AC, lights, locks', Wrench],
            ['/tenant/documents', 'Your documents', 'Agreement, NID and other papers', FolderOpen],
            ['/tenant/bills', 'Payment history', 'Bills and receipts', ReceiptText],
            ['/tenant/notices', 'Notices', unread.length ? `${unread.length} unread` : 'From your manager', Megaphone],
          ].map(([to, title, sub, Icon]) => (
            <Link key={to} to={to} className="card flex items-center gap-4 p-4 transition hover:border-ink-2/40">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-mist text-ink"><Icon size={20} aria-hidden="true" /></span>
              <span><span className="block font-medium">{title}</span><span className="block text-[14px] text-muted">{sub}</span></span>
            </Link>
          ))}
        </div>
      </div>

      {bills.data.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-[20px] font-bold">Recent bills</h2>
          <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {bills.data.slice(0, 4).map((b) => { const [tone, label] = BILL_BADGE[billState(b)]; return (
              <li key={b.id} className="card p-4"><p className="text-muted">{monthLabel(b.month)}</p><p className="num font-display text-[22px] font-bold">{taka(b.total)}</p><Badge tone={tone} className="mt-2">{label}</Badge></li>
            ); })}
          </ul>
        </section>
      )}
      {paying && <PayModal bill={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); bills.reload(); }} />}
    </>
  );
}
