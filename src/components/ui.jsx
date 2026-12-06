import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { initials } from '../lib/format';

const cx = (...a) => a.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size = 'md', loading, className, children, ...p }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap';
  const sizes = { sm: 'h-8 px-3 text-[13.5px]', md: 'h-10 px-4 text-[14.5px]', lg: 'h-12 px-5 text-[15.5px]' };
  const variants = {
    primary: 'bg-jade text-white hover:bg-jade-dark',
    dark: 'bg-ink text-white hover:bg-ink-2',
    secondary: 'bg-surface text-ink border border-line hover:border-ink-2/40 hover:bg-mist/40',
    ghost: 'text-ink-2 hover:bg-mist',
    danger: 'bg-surface text-brick border border-brick/30 hover:bg-brick-soft',
  };
  return (
    <button className={cx(base, sizes[size], variants[variant], className)} disabled={loading || p.disabled} {...p}>
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

// Use `group` when the field holds several buttons or inputs instead of one control.
export function Field({ label, hint, error, children, className, group }) {
  const Tag = group ? 'div' : 'label';
  const extra = group ? { role: 'group', 'aria-label': label } : {};
  return (
    <Tag className={cx('block', className)} {...extra}>
      {label && <span className="label">{label}</span>}
      {children}
      {error ? <span className="mt-1.5 block text-[13px] text-brick">{error}</span> : hint && <span className="mt-1.5 block text-[13px] text-muted">{hint}</span>}
    </Tag>
  );
}

const TONES = {
  paid: 'bg-jade-soft text-jade-dark',
  due: 'bg-marigold-soft text-marigold-ink',
  cash: 'bg-sky-soft text-sky',
  overdue: 'bg-brick-soft text-brick',
  neutral: 'bg-mist text-ink-2',
  urgent: 'bg-brick-soft text-brick',
  info: 'bg-sky-soft text-sky',
};
export function Badge({ tone = 'neutral', children, className }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-medium', TONES[tone], className)}>{children}</span>;
}

export const BILL_BADGE = {
  paid: ['paid', 'Paid'], due: ['due', 'Due'], overdue: ['overdue', 'Overdue'], cash: ['cash', 'Cash requested'], none: ['neutral', 'No bill'],
};

export function Avatar({ name, size = 36, tone = 'jade' }) {
  const bg = tone === 'jade' ? 'bg-jade-soft text-jade-dark' : 'bg-marigold-soft text-marigold-ink';
  return <span className={cx('inline-grid shrink-0 place-items-center rounded-full font-display font-bold', bg)} style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials(name)}</span>;
}

export function PageHeader({ title, sub, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] leading-tight font-bold sm:text-[32px]">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-mist text-ink-2"><Icon size={22} aria-hidden="true" /></span>}
      <p className="font-display text-[18px] font-bold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loading({ label = 'Loading' }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-muted"><Loader2 className="animate-spin" size={18} aria-hidden="true" />{label}…</div>;
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="card flex items-center justify-between gap-4 border-brick/30 bg-brick-soft/50 p-4 text-brick">
      <span className="flex items-center gap-2"><AlertTriangle size={18} aria-hidden="true" />{error}</span>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

// Side sheet on desktop, bottom sheet on phones.
// Runs Escape-to-close and page-scroll locking only when the dialog opens,
// so re-renders of the parent never steal focus from what the user is typing.
function useDialog(open, onClose, ref, focusFirst) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && close.current();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (focusFirst) (ref.current?.querySelector('[data-autofocus],input,select,textarea') || ref.current?.querySelector('button'))?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; before?.focus?.(); };
  }, [open, ref, focusFirst]);
}

export function Sheet({ open, onClose, title, children, footer, wide }) {
  const ref = useRef(null);
  useDialog(open, onClose, ref, true);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div ref={ref} className={cx('relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-paper shadow-2xl sm:max-h-none sm:rounded-none', wide ? 'sm:w-[620px]' : 'sm:w-[480px]')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-[20px] font-bold">{title}</h2>
          <button className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-mist" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-surface px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer }) {
  const ref = useRef(null);
  useDialog(open, onClose, ref, true);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div ref={ref} className="card relative w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-[20px] font-bold">{title}</h2>
          <button className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-mist" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone = 'ok') => {
    const id = Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-3 text-[14.5px] shadow-lg', t.tone === 'error' ? 'bg-brick text-white' : 'bg-ink text-white')}>
            {t.tone === 'error' ? <AlertTriangle size={17} aria-hidden="true" /> : <CheckCircle2 size={17} className="text-marigold" aria-hidden="true" />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function Stat({ label, value, note, tone }) {
  const color = { jade: 'text-jade', brick: 'text-brick', marigold: 'text-marigold-ink' }[tone] || 'text-ink';
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[13.5px] text-muted">{label}</p>
      <p className={cx('num mt-1 font-display text-[26px] leading-none font-bold sm:text-[28px]', color)}>{value}</p>
      {note && <p className="mt-2 text-[13px] text-muted">{note}</p>}
    </div>
  );
}

export { cx };
