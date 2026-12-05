import { useState } from 'react';
import { CreditCard, Smartphone, Banknote } from 'lucide-react';
import { api } from '../lib/api';
import { taka, monthLabel } from '../lib/format';
import { Button, Modal, cx, useToast } from './ui';

const OPTIONS = [
  ['online', 'Card or online banking', CreditCard],
  ['bkash', 'bKash', Smartphone],
  ['cash', 'Pay cash to the manager', Banknote],
];

export default function PayModal({ bill, onClose, onDone }) {
  const toast = useToast();
  const [method, setMethod] = useState('online');
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    setBusy(true);
    try {
      const r = await api(`/my/bills/${bill.id}/pay`, { method: 'POST', body: { method } });
      toast(r.status === 'paid' ? 'Payment done. Your receipt is ready.' : 'Your manager has been told you will pay in cash.');
      onDone(r);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Pay ${monthLabel(bill.month)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={pay} loading={busy}>{method === 'cash' ? 'Tell my manager' : `Pay ${taka(bill.total)}`}</Button></>}>
      <p className="num font-display text-[34px] leading-none font-bold">{taka(bill.total)}</p>
      <fieldset className="mt-4 space-y-2">
        <legend className="label">Payment method</legend>
        {OPTIONS.map(([k, label, Icon]) => (
          <label key={k} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border p-3', method === k ? 'border-jade bg-jade-soft/60' : 'border-line bg-surface')}>
            <input type="radio" name="method" value={k} checked={method === k} onChange={() => setMethod(k)} className="accent-[#1F6F5C]" />
            <Icon size={18} className="text-ink-2" aria-hidden="true" />{label}
          </label>
        ))}
      </fieldset>
      <p className="mt-3 text-[13.5px] text-muted">
        {method === 'cash' ? 'Your bill shows "Cash requested" until the manager records the payment.' : 'Demo checkout: no real money moves until a payment gateway such as SSLCommerz or bKash is connected.'}
      </p>
    </Modal>
  );
}
