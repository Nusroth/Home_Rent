import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, BellRing, ReceiptText, Sparkles } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api, openProtected } from '../../lib/api';
import { taka, monthKey, monthLabel, shiftMonth, dateLabel, billState, METHOD } from '../../lib/format';
import { Badge, BILL_BADGE, Button, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Stat, cx, useToast } from '../../components/ui';

function ReceiveModal({ bill, onClose, onDone }) {
  const toast = useToast();
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await api(`/bills/${bill.id}/receive`, { method: 'POST', body: { method, reference } }); toast(`Payment from ${bill.tenant_name} recorded`); onDone(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Record a payment"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy}>Record {taka(bill.total)}</Button></>}>
      <p className="text-ink-2">{bill.tenant_name} · Flat {bill.flat_name} · {monthLabel(bill.month)}</p>
      <div className="mt-4 space-y-4">
        <Field label="How did they pay?">
          <select className="field" value={method} onChange={(e) => setMethod(e.target.value)}>
            {['cash', 'bkash', 'bank', 'online'].map((m) => <option key={m} value={m}>{METHOD[m]}</option>)}
          </select>
        </Field>
        {method !== 'cash' && <Field label="Transaction ID (optional)"><input className="field" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. 9BX4K2L0" /></Field>}
        <p className="text-[13.5px] text-muted">A receipt is created and the tenant can see it in their portal.</p>
      </div>
    </Modal>
  );
}

export default function Billing() {
  const toast = useToast();
  const [month, setMonth] = useState(monthKey());
  const [tab, setTab] = useState('all');
  const [receiving, setReceiving] = useState(null);
  const [busy, setBusy] = useState('');
  const { data, error, loading, reload } = useApi(`/bills?month=${month}`);
  const flats = useApi('/flats');

  const generate = async () => {
    setBusy('gen');
    try { const r = await api('/bills/generate', { method: 'POST', body: { month } }); toast(r.created ? `${r.created} bills created for ${monthLabel(month)}` : 'Every occupied flat already has a bill this month'); reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const remind = async (unpaid) => {
    setBusy('remind');
    try {
      for (const b of unpaid) {
        await api('/notifications', { method: 'POST', body: { type: 'bill', flat_id: b.flat_id, title: `Reminder: ${monthLabel(month)} bill`, message: `Your bill of ${taka(b.total)} is due on ${dateLabel(b.due_date)}. You can pay online or ask to pay in cash from the Bills page.` } });
      }
      toast(`Reminder sent to ${unpaid.length} ${unpaid.length === 1 ? 'tenant' : 'tenants'}`);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };

  if ((loading && !data) || (flats.loading && !flats.data)) return <Loading />;
  if (error || flats.error) return <ErrorBox error={error || flats.error} onRetry={reload} />;

  const bills = data.bills;
  const occupied = flats.data.filter((f) => f.tenant_id).length;
  const missing = Math.max(0, occupied - bills.filter((b) => b.tenant_id).length);
  const billed = bills.reduce((s, b) => s + b.total, 0);
  const collected = bills.filter((b) => b.status === 'paid').reduce((s, b) => s + b.total, 0);
  const unpaid = bills.filter((b) => b.status !== 'paid');
  const shown = bills.filter((b) => tab === 'all' || (tab === 'unpaid' ? b.status !== 'paid' : b.status === 'paid'));

  return (
    <>
      <PageHeader title="Billing" sub="Monthly bills and payments"
        actions={<Button variant="secondary" onClick={() => openProtected('/payments?format=csv', 'payments.csv').catch((e) => toast(e.message, 'error'))}><Download size={17} aria-hidden="true" />Export payments (CSV)</Button>} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
          <button className="grid h-9 w-9 place-items-center rounded-lg hover:bg-mist" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft size={19} /></button>
          <span className="min-w-[150px] text-center font-display text-[17px] font-bold">{monthLabel(month)}</span>
          <button className="grid h-9 w-9 place-items-center rounded-lg hover:bg-mist disabled:opacity-40" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= shiftMonth(monthKey(), 1)} aria-label="Next month"><ChevronRight size={19} /></button>
        </div>
        <div className="flex flex-wrap gap-2">
          {unpaid.length > 0 && <Button variant="secondary" loading={busy === 'remind'} onClick={() => remind(unpaid)}><BellRing size={17} aria-hidden="true" />Remind {unpaid.length} unpaid</Button>}
          {missing > 0 && <Button loading={busy === 'gen'} onClick={generate}><Sparkles size={17} aria-hidden="true" />Generate {missing} {missing === 1 ? 'bill' : 'bills'}</Button>}
        </div>
      </div>

      {bills.length === 0 ? (
        <div className="card"><Empty icon={ReceiptText} title={`No bills for ${monthLabel(month)}`} text={occupied ? `Create a bill for each of the ${occupied} occupied flats using their rent and charges. Tenants are told it's ready.` : 'Add tenants to flats first.'}
          action={occupied > 0 && <Button loading={busy === 'gen'} onClick={generate}><Sparkles size={17} aria-hidden="true" />Generate bills</Button>} /></div>
      ) : (<>
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Stat label="Billed" value={taka(billed)} note={`${bills.length} bills`} />
          <Stat label="Collected" value={taka(collected)} tone="jade" note={`${bills.length - unpaid.length} paid`} />
          <Stat label="Outstanding" value={taka(billed - collected)} tone={unpaid.length ? 'marigold' : undefined} note={`${unpaid.length} unpaid`} />
        </div>

        <div className="card overflow-hidden">
          <div className="flex gap-1 border-b border-line px-3 pt-2" role="tablist">
            {[['all', `All ${bills.length}`], ['unpaid', `Unpaid ${unpaid.length}`], ['paid', `Paid ${bills.length - unpaid.length}`]].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('-mb-px border-b-2 px-3 py-2.5 text-[14.5px] font-medium', tab === k ? 'border-jade text-ink' : 'border-transparent text-muted hover:text-ink')}>{l}</button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[14.5px]">
              <thead><tr className="border-b border-line text-left text-[13px] text-muted">
                {['Flat', 'Tenant', 'Amount', 'Due', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
              </tr></thead>
              <tbody>
                {shown.map((b) => {
                  const [tone, label] = BILL_BADGE[billState(b)];
                  return (
                    <tr key={b.id} className="border-b border-line/70">
                      <td className="px-4 py-3 font-display font-bold">{b.flat_name}</td>
                      <td className="px-4 py-3">{b.tenant_name || <span className="text-muted">Moved out</span>}</td>
                      <td className="num px-4 py-3 font-medium">{taka(b.total)}</td>
                      <td className="px-4 py-3 text-ink-2">{dateLabel(b.due_date)}</td>
                      <td className="px-4 py-3"><Badge tone={tone}>{label}</Badge>{b.method && <span className="ml-2 text-[13px] text-muted">{METHOD[b.method]}</span>}</td>
                      <td className="px-4 py-3 text-right">
                        {b.status === 'paid'
                          ? <Link to={`/receipt/${b.payment_id}`} className="font-medium text-jade hover:underline">Receipt {b.receipt_no}</Link>
                          : <Button size="sm" variant={b.status === 'cash_requested' ? 'primary' : 'secondary'} onClick={() => setReceiving(b)}>Record payment</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {shown.length === 0 && <p className="p-6 text-center text-muted">{tab === 'unpaid' ? 'Everyone has paid for this month.' : 'No paid bills yet this month.'}</p>}
          </div>
        </div>
      </>)}
      {receiving && <ReceiveModal bill={receiving} onClose={() => setReceiving(null)} onDone={() => { setReceiving(null); reload(); }} />}
    </>
  );
}
