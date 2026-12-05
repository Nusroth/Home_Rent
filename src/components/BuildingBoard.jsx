import { billState, initials } from '../lib/format';
import { cx } from './ui';

const STYLE = {
  paid: 'bg-jade text-white border-jade',
  due: 'bg-marigold text-ink border-marigold',
  cash: 'bg-sky text-white border-sky',
  overdue: 'bg-brick text-white border-brick',
  vacant: 'bg-surface text-muted border-dashed border-ink-2/35',
  repair: 'hatch text-ink-2 border-ink-2/25',
};

export function flatState(f) {
  if (f.status === 'repair') return 'repair';
  if (!f.tenant_id) return 'vacant';
  if (f.overdue_count > 0) return 'overdue';
  const s = billState(f.bill_status ? { status: f.bill_status, due_date: f.due_date || '2999-01-01' } : null);
  return s === 'none' ? 'due' : s;
}

export const LEGEND = [['paid', 'Paid this month'], ['due', 'Bill due'], ['cash', 'Cash requested'], ['overdue', 'Overdue'], ['vacant', 'Vacant'], ['repair', 'Under repair']];

export function Legend({ only }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-ink-2">
      {LEGEND.filter(([k]) => !only || only.includes(k)).map(([k, label]) => (
        <li key={k} className="flex items-center gap-1.5"><span className={cx('inline-block h-3 w-3 rounded-[3px] border', STYLE[k])} />{label}</li>
      ))}
    </ul>
  );
}

// A front view of the building: one row per floor, one window per flat.
export default function BuildingBoard({ flats, onSelect, selectedId }) {
  const floors = [...new Set(flats.map((f) => f.floor))].sort((a, b) => b - a);
  const perFloor = Math.max(1, ...floors.map((fl) => flats.filter((f) => f.floor === fl).length));
  return (
    <div className="mx-auto w-full max-w-[560px]">
      <div className="mx-6 h-3 rounded-t-md bg-ink-2/80" />
      <div className="rounded-t-sm border-x-[10px] border-t-[10px] border-ink bg-ink px-3 pt-3 pb-2 sm:px-4">
        {floors.map((fl) => {
          const row = flats.filter((f) => f.floor === fl).sort((a, b) => a.name.localeCompare(b.name));
          return (
            <div key={fl} className="mb-2 flex items-stretch gap-2 sm:gap-3">
              <span className="num w-7 shrink-0 self-center text-right text-[12px] text-white/45">{fl}F</span>
              <div className="grid flex-1 gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${perFloor}, minmax(0,1fr))` }}>
                {row.map((f) => {
                  const st = flatState(f);
                  return (
                    <button key={f.id} type="button" onClick={() => onSelect?.(f)}
                      className={cx('group relative flex h-[62px] flex-col justify-between rounded-[6px] border-2 px-2.5 py-1.5 text-left transition hover:-translate-y-0.5 sm:h-[70px]',
                        STYLE[st], selectedId === f.id && 'ring-2 ring-marigold ring-offset-2 ring-offset-ink')}
                      aria-label={`Flat ${f.name}, ${st === 'vacant' ? 'vacant' : f.tenant_name || ''}, ${st}`}>
                      <span className="flex items-center justify-between">
                        <span className="font-display text-[15px] font-bold leading-none">{f.name}</span>
                        {f.tenant_name && <span className="text-[11.5px] font-medium opacity-80">{initials(f.tenant_name)}</span>}
                      </span>
                      <span className="text-[11.5px] leading-tight opacity-85">
                        {st === 'vacant' ? 'Vacant' : st === 'repair' ? 'Repair' : st === 'paid' ? 'Paid' : st === 'cash' ? 'Cash' : st === 'overdue' ? 'Overdue' : 'Due'}
                      </span>
                      <span className="pointer-events-none absolute inset-x-2 top-1/2 h-px bg-current opacity-10" />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div className="mt-3 flex items-end justify-center gap-2 border-t border-white/10 pt-2">
          <span className="h-9 w-12 rounded-t-md bg-marigold/90" />
          <span className="h-9 w-12 rounded-t-md bg-white/10" />
        </div>
      </div>
      <div className="h-2 rounded-b-md bg-ink-2/60" />
    </div>
  );
}
