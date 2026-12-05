import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutGrid, Building2, Users, ReceiptText, Wrench, Megaphone, Wallet, UserRound, LogOut, Menu, X, Home, FolderOpen } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Avatar, cx } from './ui';
import Logo from './Logo';

const NAV = {
  admin: [
    ['/admin', 'Overview', LayoutGrid, true],
    ['/admin/flats', 'Flats', Building2],
    ['/admin/tenants', 'Tenants', Users],
    ['/admin/billing', 'Billing', ReceiptText],
    ['/admin/maintenance', 'Maintenance', Wrench],
    ['/admin/notices', 'Notices', Megaphone],
    ['/admin/money', 'Expenses & reports', Wallet],
    ['/admin/profile', 'Profile', UserRound],
  ],
  tenant: [
    ['/tenant', 'Home', Home, true],
    ['/tenant/bills', 'Bills & payments', ReceiptText],
    ['/tenant/requests', 'Repair requests', Wrench],
    ['/tenant/documents', 'Documents', FolderOpen],
    ['/tenant/notices', 'Notices', Megaphone],
    ['/tenant/profile', 'Profile', UserRound],
  ],
};

function Nav({ items, onNavigate }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {items.map(([to, label, Icon, end]) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) => cx('flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] transition',
            isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white')}>
          {({ isActive }) => (<>
            <Icon size={19} aria-hidden="true" className={isActive ? 'text-marigold' : ''} />
            {label}
          </>)}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { user, flat, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const items = NAV[user.role];
  const who = (
    <div className="flex items-center gap-3">
      <Avatar name={user.name} size={38} tone="marigold" />
      <div className="min-w-0">
        <p className="truncate text-[14.5px] font-medium text-white">{user.name}</p>
        <p className="truncate text-[13px] text-white/55">{user.role === 'admin' ? 'Property manager' : `Flat ${flat?.name || ''}`}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="no-print sticky top-0 hidden h-screen flex-col bg-ink px-4 py-5 lg:flex">
        <div className="px-2 pb-6"><Logo light /></div>
        <Nav items={items} />
        <div className="mt-auto space-y-3 border-t border-white/10 pt-4">
          {who}
          <button onClick={signOut} className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[14.5px] text-white/65 hover:bg-white/5 hover:text-white">
            <LogOut size={18} aria-hidden="true" /> Log out
          </button>
        </div>
      </aside>

      <header className="no-print sticky top-0 z-30 flex items-center justify-between bg-ink px-4 py-3 lg:hidden">
        <Logo light small />
        <button className="grid h-10 w-10 place-items-center rounded-lg text-white hover:bg-white/10" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[82%] max-w-[320px] flex-col bg-ink px-4 py-4">
            <div className="mb-5 flex items-center justify-between px-1">{who}
              <button className="grid h-10 w-10 place-items-center rounded-lg text-white hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Close menu"><X size={22} /></button>
            </div>
            <Nav items={items} onNavigate={() => setOpen(false)} />
            <button onClick={signOut} className="mt-auto flex items-center gap-3 rounded-[10px] px-3 py-3 text-white/70 hover:bg-white/5"><LogOut size={18} aria-hidden="true" /> Log out</button>
          </div>
        </div>
      )}

      <main key={loc.pathname} className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <Outlet />
      </main>
    </div>
  );
}
