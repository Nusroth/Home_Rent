export const taka = (n) => `৳${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function monthLabel(key, short = false) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-GB', { month: short ? 'short' : 'long', year: 'numeric' });
}

export function shiftMonth(key, n) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + n, 1));
}

export function dateLabel(v, withTime = false) {
  if (!v) return '';
  const d = typeof v === 'string' && v.length === 10 ? new Date(`${v}T00:00:00`) : new Date(v);
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });
}

export function ago(v) {
  const s = (Date.now() - new Date(v).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return dateLabel(v);
}

export const isOverdue = (bill) => bill.status !== 'paid' && new Date(`${bill.due_date}T23:59:59`) < new Date();

export function billState(bill) {
  if (!bill) return 'none';
  if (bill.status === 'paid') return 'paid';
  if (isOverdue(bill)) return 'overdue';
  if (bill.status === 'cash_requested') return 'cash';
  return 'due';
}

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export const sizeLabel = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export const METHOD = { online: 'Card / online', bkash: 'bKash', cash: 'Cash', bank: 'Bank transfer' };
