
'use client';
import { useState } from 'react';
import apiClient from '@/lib/apiClient';
import toast from 'react-hot-toast';

export function ReportImage({ assetId }: { assetId?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (!assetId) return null;
  return <div className="relative z-20">
    <button type="button" className="rounded bg-background/90 px-2 py-1 text-xs text-foreground" onClick={event => { event.preventDefault(); setOpen(true); }}>Report image</button>
    {open && <div role="dialog" aria-modal="true" aria-label="Report image" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form className="w-full max-w-sm space-y-3 rounded-xl bg-background p-5 text-foreground" onSubmit={async event => {
        event.preventDefault(); setBusy(true);
        try {
          await apiClient.post('/media-reports', { assetId, reason: reason.trim() });
          toast.success('Image reported'); setOpen(false); setReason('');
        } catch { toast.error('Could not report image. Please sign in and try again.'); }
        finally { setBusy(false); }
      }}>
        <label htmlFor={'report-'+assetId}>Why are you reporting this image?</label>
        <textarea id={'report-'+assetId} autoFocus required minLength={5} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} className="w-full rounded border p-2" />
        <div className="flex gap-3"><button disabled={busy || reason.trim().length < 5} type="submit">{busy ? 'Sending…' : 'Submit report'}</button><button type="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button></div>
      </form>
    </div>}
  </div>;
}
