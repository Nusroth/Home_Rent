import { useRef, useState } from 'react';
import { Plus, Wrench, ImagePlus, X } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api, readFile } from '../../lib/api';
import { ago } from '../../lib/format';
import { Badge, Button, Empty, ErrorBox, Field, Loading, PageHeader, Sheet, cx, useToast } from '../../components/ui';

const STEPS = [['received', 'Received'], ['in_progress', 'In progress'], ['done', 'Done']];

function NewRequest({ onClose, onSaved }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [f, setF] = useState({ title: '', description: '', priority: 'normal' });
  const [image, setImage] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    try { const img = await readFile(file); if (!img.mime.startsWith('image/')) throw new Error('Attach a photo (JPG, PNG or WebP)'); setImage(img); setErr(''); } catch (e) { setErr(e.message); }
  };
  const save = async () => {
    if (!f.title.trim() || !f.description.trim()) return setErr('Tell us what is wrong and where');
    setBusy(true); setErr('');
    try { await api('/maintenance', { method: 'POST', body: { ...f, image } }); toast('Request sent to your manager'); onSaved(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title="Report a repair" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy}>Send request</Button></>}>
      <div className="space-y-4">
        <Field label="What needs fixing?"><input className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Leaking kitchen tap" /></Field>
        <Field label="Details" hint="Where is it, and when did it start?"><textarea className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="How urgent?" group>
          <div className="grid grid-cols-3 gap-2">
            {[['low', 'Can wait'], ['normal', 'Soon'], ['urgent', 'Urgent']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setF({ ...f, priority: k })} aria-pressed={f.priority === k}
                className={cx('h-10 rounded-[10px] border text-[14px] font-medium', f.priority === k ? (k === 'urgent' ? 'border-brick bg-brick-soft text-brick' : 'border-jade bg-jade-soft text-jade-dark') : 'border-line bg-surface text-ink-2')}>{l}</button>
            ))}
          </div>
        </Field>
        <div>
          <span className="label">Photo (optional)</span>
          {image ? (
            <div className="relative"><img src={image.data} alt="Attached" className="max-h-56 w-full rounded-xl border border-line object-cover" />
              <button onClick={() => setImage(null)} className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-ink/70 text-white" aria-label="Remove photo"><X size={16} /></button></div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-ink-2 hover:border-jade hover:text-jade">
              <ImagePlus size={22} aria-hidden="true" /><span className="text-[14px]">Add a photo, up to 2 MB</span>
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files[0])} />
        </div>
        {err && <p className="text-[14px] text-brick" role="alert">{err}</p>}
      </div>
    </Sheet>
  );
}

export default function Requests() {
  const { data, error, loading, reload } = useApi('/maintenance');
  const [adding, setAdding] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="Repair requests" sub="Tell your manager what needs fixing and follow its progress"
        actions={<Button onClick={() => setAdding(true)}><Plus size={17} aria-hidden="true" />Report a repair</Button>} />
      {data.length === 0 ? (
        <div className="card"><Empty icon={Wrench} title="Nothing reported yet" text="If something in your flat breaks, report it here with a photo." action={<Button onClick={() => setAdding(true)}><Plus size={17} aria-hidden="true" />Report a repair</Button>} /></div>
      ) : (
        <ul className="space-y-3">
          {data.map((r) => {
            const idx = STEPS.findIndex(([k]) => k === r.status);
            return (
              <li key={r.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="font-display text-[18px] font-bold">{r.title}</p><p className="text-[13.5px] text-muted">Sent {ago(r.created_at)}</p></div>
                  {r.priority === 'urgent' && <Badge tone="urgent">Urgent</Badge>}
                </div>
                <p className="mt-2 text-ink-2">{r.description}</p>
                <ol className="mt-4 grid grid-cols-3 gap-2" aria-label="Progress">
                  {STEPS.map(([k, l], i) => (
                    <li key={k} className="text-[13px]">
                      <span className={cx('block h-1.5 rounded-full', i <= idx ? (r.status === 'done' ? 'bg-jade' : 'bg-marigold') : 'bg-mist')} />
                      <span className={cx('mt-1.5 block', i <= idx ? 'font-medium text-ink' : 'text-muted')}>{l}</span>
                    </li>
                  ))}
                </ol>
                {r.admin_note && <p className="mt-3 rounded-lg bg-mist px-3 py-2 text-[14.5px]"><span className="font-medium">Manager:</span> {r.admin_note}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {adding && <NewRequest onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </>
  );
}
