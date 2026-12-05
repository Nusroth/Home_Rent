import { useEffect } from 'react';
import { Megaphone } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { ago } from '../../lib/format';
import { Badge, Empty, ErrorBox, Loading, PageHeader } from '../../components/ui';
import { TYPE } from '../admin/Notices';

export default function TenantNotices() {
  const { data, error, loading, reload } = useApi('/notifications');
  useEffect(() => {
    const unread = (data || []).filter((n) => !n.read).map((n) => n.id);
    if (unread.length) api('/notifications/read', { method: 'POST', body: { ids: unread } }).catch(() => {});
  }, [data]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="Notices" sub="Messages from your property manager" />
      {data.length === 0 ? <div className="card"><Empty icon={Megaphone} title="No notices yet" text="When your manager posts building news or reminders, you'll see them here." /></div> : (
        <ul className="space-y-3">
          {data.map((n) => (
            <li key={n.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={TYPE[n.type][0]}>{TYPE[n.type][1]}</Badge>
                {!n.read && <Badge tone="due">New</Badge>}
                <span className="text-[13px] text-muted">{ago(n.created_at)}</span>
              </div>
              <p className="mt-2 font-display text-[18px] font-bold">{n.title}</p>
              <p className="mt-1 whitespace-pre-line text-ink-2">{n.message}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
