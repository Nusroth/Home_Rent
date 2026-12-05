import { useRef, useState } from 'react';
import { FileText, Image, Trash2, UploadCloud } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api, openProtected, readFile } from '../../lib/api';
import { dateLabel, sizeLabel } from '../../lib/format';
import { Button, ErrorBox, Loading, Modal, PageHeader, cx, useToast } from '../../components/ui';

export default function Documents() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/my/documents');
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const upload = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    let ok = 0;
    for (const file of files) {
      try { await api('/my/documents', { method: 'POST', body: await readFile(file) }); ok++; }
      catch (e) { toast(`${file.name}: ${e.message}`, 'error'); }
    }
    if (ok) toast(`${ok} ${ok === 1 ? 'document' : 'documents'} uploaded`);
    setBusy(false);
    reload();
  };
  const remove = async () => {
    try { await api(`/my/documents/${del.id}`, { method: 'DELETE' }); toast('Document deleted'); setDel(null); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="Documents" sub="Keep your rental agreement, NID and other papers here. Your manager can see them too." />
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload([...e.dataTransfer.files]); }}
        className={cx('flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition', drag ? 'border-jade bg-jade-soft/50' : 'border-line bg-surface')}>
        <UploadCloud size={30} className="text-jade" aria-hidden="true" />
        <p className="font-medium">Drop files here</p>
        <p className="text-[14px] text-muted">PDF, JPG, PNG or WebP, up to 2 MB each</p>
        <Button className="mt-2" variant="secondary" loading={busy} onClick={() => input.current?.click()}>Choose files</Button>
        <input ref={input} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { upload([...e.target.files]); e.target.value = ''; }} />
      </div>

      <section className="mt-6">
        {loading && !data ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : data.length === 0 ? (
          <p className="text-center text-muted">No documents yet. Your rental agreement is a good first one to add.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((d) => {
              const Icon = d.mime.startsWith('image/') ? Image : FileText;
              return (
                <li key={d.id} className="card flex items-center gap-3 p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-mist text-ink-2"><Icon size={20} aria-hidden="true" /></span>
                  <button className="min-w-0 flex-1 text-left" onClick={() => openProtected(`/files/${d.id}`).catch((e) => toast(e.message, 'error'))}>
                    <span className="block truncate font-medium hover:underline">{d.name}</span>
                    <span className="block text-[13px] text-muted">{sizeLabel(d.size)} · {dateLabel(d.created_at)}</span>
                  </button>
                  <button onClick={() => setDel(d)} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-brick-soft hover:text-brick" aria-label={`Delete ${d.name}`}><Trash2 size={17} /></button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <Modal open={!!del} onClose={() => setDel(null)} title="Delete this document?"
        footer={<><Button variant="secondary" onClick={() => setDel(null)}>Cancel</Button><Button variant="danger" onClick={remove}>Delete</Button></>}>
        <p className="text-ink-2">{del?.name} will be removed for you and your manager.</p>
      </Modal>
    </>
  );
}
