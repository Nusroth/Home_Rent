import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ReceiptText } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { taka, monthLabel, dateLabel, billState, METHOD } from '../../lib/format';
import { Badge, BILL_BADGE, Button, Empty, ErrorBox, Loading, PageHeader } from '../../components/ui';
import PayModal from '../../components/PayModal';

export default function Bills() {
  const { data, error, loading, reload } = useApi('/my/bills');
  const [paying, setPaying] = useState(null);
  const [openId, setOpenId] = useState(null);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const latest = data[0];

  return (
    <>
      <PageHeader title="Bills & payments" sub="Every bill, what it includes, and your receipts" />
      {data.length === 0 ? <div className="card"><Empty icon={ReceiptText} title="No bills yet" text="Your manager creates a bill each month. It will show up here." /></div> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <ul className="space-y-3">
            {data.map((b) => {
              const st = billState(b);
              const [tone, label] = BILL_BADGE[st];
              const open = openId === b.id;
              return (
                <li key={b.id} className="card overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                    <div>
                      <p className="font-display text-[18px] font-bold">{monthLabel(b.month)}</p>
                      <p className="text-[14px] text-muted">{b.status === 'paid' ? `Paid ${dateLabel(b.paid_on || b.paid_at)} · ${METHOD[b.method] || ''}` : `Due ${dateLabel(b.due_date)}`}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="num font-display text-[20px] font-bold">{taka(b.total)}</span>
                      <Badge tone={tone}>{label}</Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-line bg-paper/60 px-4 py-2.5 sm:px-5">
                    <button className="text-[14px] font-medium text-ink-2 hover:text-ink" onClick={() => setOpenId(open ? null : b.id)} aria-expanded={open}>{open ? 'Hide breakdown' : 'Show breakdown'}</button>
                    <span className="ml-auto flex gap-2">
                      {b.status === 'paid' && <Link to={`/receipt/${b.payment_id}`} className="inline-flex h-8 items-center rounded-[10px] px-3 text-[14px] font-medium text-jade hover:bg-jade-soft">Receipt {b.receipt_no}</Link>}
                      {b.status !== 'paid' && <Button size="sm" variant={b.status === 'unpaid' ? 'primary' : 'secondary'} onClick={() => setPaying(b)}>{b.status === 'unpaid' ? 'Pay now' : 'Pay online instead'}</Button>}
                    </span>
                  </div>
                  {open && (
                    <ul className="divide-y divide-line border-t border-line px-4 sm:px-5">
                      {b.items.map((it) => <li key={it.label} className="flex justify-between py-2 text-[14.5px]"><span className="text-ink-2">{it.label}</span><span className="num">{taka(it.amount)}</span></li>)}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          {latest && (
            <aside className="card h-fit p-5">
              <h2 className="text-[18px] font-bold">What you pay each month</h2>
              <ul className="mt-3 space-y-2 text-[14.5px]">
                {latest.items.map((it) => <li key={it.label} className="flex justify-between"><span className="text-ink-2">{it.label}</span><span className="num">{taka(it.amount)}</span></li>)}
              </ul>
              <p className="mt-3 flex justify-between border-t border-line pt-3 font-display text-[18px] font-bold"><span>Total</span><span className="num">{taka(latest.total)}</span></p>
            </aside>
          )}
        </div>
      )}
      {paying && <PayModal bill={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload(); }} />}
    </>
  );
}
