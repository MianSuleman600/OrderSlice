'use client';

import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ADMIN_SESSION_QUERY_KEY } from '@/hooks/useAdminAuth';
import { ADMIN_REAUTH_REQUIRED, adminApi, extractApiCode, extractApiError } from '@/lib/api';

export default function AdminReauthDialog() {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(ADMIN_REAUTH_REQUIRED, show);
    return () => window.removeEventListener(ADMIN_REAUTH_REQUIRED, show);
  }, []);

  function close() {
    setCode('');
    setError('');
    setOpen(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setVerifying(true);
    try {
      await adminApi.post('/auth/mfa/reauthenticate', { code });
      close();
      toast.success('Identity verified. Retry the action to confirm it.');
    } catch (error) {
      if (extractApiCode(error) === 'ADMIN_SESSION_EXPIRED') {
        close();
        void client.invalidateQueries({ queryKey: ADMIN_SESSION_QUERY_KEY });
      } else {
        setError(extractApiError(error));
        setCode('');
      }
    } finally {
      setVerifying(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !verifying) close(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Verify this action</DialogTitle>
          <DialogDescription>Enter a fresh code from your authenticator app, then retry the action.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Label htmlFor="admin-reauth-code">6-digit authenticator code</Label>
          <Input id="admin-reauth-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required
            value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={verifying}>{verifying ? 'Verifying…' : 'Verify'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
