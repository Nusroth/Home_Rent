import { useState } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { taka, monthLabel, dateLabel } from '../../lib/format';
import { Badge, Button, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Stat, useToast } from '../../components/ui';

const CATS = { utilities: 'Utilities', repairs: 'Repairs', staff: 'Staff', tax: 'Tax and fees', other: 'Other' };

function Chart({ months }) {
  const max = Math.max(1, ...months.flatMap((m) => [m.collected, m.expenses]));
  return (
    <div>
      <div className="flex h-56 items-end gap-3 sm:gap-5" role="img" aria-label="Money collected and spent per month">
        {months.map((m) => (
          <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <div className="flex h-full w-full items-end justify-center gap-1">
              <div className="w-1/2 max-w-[26px] rounded-t-md bg-jade" style={{ height: `${(m.collected / max) * 100}%` }} title={`Collected ${taka(m.collected)}`} />
              <div className="w-1/2 max-w-[26px] rounded-t-md bg-marigold" style={{ height: `${(m.expenses / max) * 100}%` }} title={`Spent ${taka(m.expenses)}`} />
            </div>
            <span className="text-[12.5px] text-muted">{monthLabel(m.month, true).split(' ')[0]}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-4 text-[13px] text-ink-2">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-jade" />Collected</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-marigold" />Spent</span>
      </div>
    </div>
  );
}

function ExpenseModal({ onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ title: '', category: 'utilities', amount: '', spent_on: new Date().toLocaleDateString('en-CA'), note: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.title.trim() || !(Number(f.amount) > 0)) return setErr('Add what it was for and an amount above 0');
    setBusy(true); setErr('');
    try { await api('/expenses', { method: 'POST', body: f }); toast('Expense added'); onSaved(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Add an expense" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy}>Add expense</Button></>}>
      <div className="space-y-4">
        <Field label="What was it for?"><input className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Generator diesel" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (৳)"><input className="field num" type="number" min="1" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Field label="Date"><input className="field" type="date" value={f.spent_on} onChange={(e) => setF({ ...f, spent_on: e.target.value })} /></Field>
        </div>
        <Field label="Category"><select className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        {err && <p className="text-[14px] text-brick" role="alert">{err}</p>}
      </div>
    </Modal>
  );
}

export default function Money() {
  const toast = useToast();
  const rep = useApi('/reports?months=6');
  const exp = useApi('/expenses');
  const [adding, setAdding] = useState(false);
  if ((rep.loading && !rep.data) || (exp.loading && !exp.data)) return <Loading />;
  if (rep.error || exp.error) return <ErrorBox error={rep.error || exp.error} onRetry={() => { rep.reload(); exp.reload(); }} />;
  const months = rep.data.months;
  const collected = months.reduce((s, m) => s + m.collected, 0);
  const spent = months.reduce((s, m) => s + m.expenses, 0);
  const remove = async (id) => { try { await api(`/expenses/${id}`, { method: 'DELETE' }); exp.reload(); rep.reload(); } catch (e) { toast(e.message, 'error'); } };

  return (
    <>
      <PageHeader title="Expenses & reports" sub="What came in, what went out, last 6 months" actions={<Button onClick={() => setAdding(true)}><Plus size={17} aria-hidden="true" />Add expense</Button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Collected" value={taka(collected)} tone="jade" />
        <Stat label="Spent" value={taka(spent)} tone="marigold" />
        <Stat label="Net income" value={taka(collected - spent)} tone={collected - spent < 0 ? 'brick' : undefined} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-5 sm:p-6"><h2 className="mb-5 text-[20px] font-bold">Month by month</h2><Chart months={months} /></section>
        <section className="card p-5 sm:p-6">
          <h2 className="text-[20px] font-bold">Where the money went</h2>
          {rep.data.by_category.length === 0 ? <p className="mt-3 text-muted">No expenses yet.</p> : (
            <ul className="mt-4 space-y-3">
              {rep.data.by_category.map((c) => (
                <li key={c.category}>
                  <div className="flex justify-between text-[14.5px]"><span>{CATS[c.category] || c.category}</span><span className="num font-medium">{taka(c.amount)}</span></div>
                  <div className="mt-1.5 h-2 rounded-full bg-mist"><div className="h-2 rounded-full bg-ink-2" style={{ width: `${(c.amount / spent) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="mt-6">
        <h2 className="mb-3 text-[20px] font-bold">Expenses</h2>
        {exp.data.length === 0 ? <div className="card"><Empty icon={Wallet} title="No expenses yet" text="Add costs like guard salary, lift servicing and electricity to see your real income." /></div> : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-[14.5px]">
              <thead><tr className="border-b border-line text-left text-[13px] text-muted">{['Date', 'For', 'Category', 'Amount', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>{exp.data.map((e) => (
                <tr key={e.id} className="border-b border-line/70">
                  <td className="px-4 py-3 text-ink-2">{dateLabel(e.spent_on)}</td><td className="px-4 py-3">{e.title}</td>
                  <td className="px-4 py-3"><Badge>{CATS[e.category]}</Badge></td><td className="num px-4 py-3 font-medium">{taka(e.amount)}</td>
                  <td className="px-4 py-3 text-right"><button onClick={() => remove(e.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-brick-soft hover:text-brick" aria-label={`Delete ${e.title}`}><Trash2 size={16} /></button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      {adding && <ExpenseModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); exp.reload(); rep.reload(); }} />}
    </>
  );
}
