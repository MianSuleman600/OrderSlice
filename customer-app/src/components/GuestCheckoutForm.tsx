'use client';

import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/features/auth/api/authApi';
import {
  isValidPakistaniMobile,
  normalizePakistaniMobileInput,
  toLocalPakistaniMobile,
} from '@/src/lib/phone';

export function GuestCheckoutForm({ onSuccess }: { onSuccess: () => void }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const localPhone = toLocalPakistaniMobile(phone);
    if (!isValidPakistaniMobile(localPhone)) {
      setError('Enter an 11-digit mobile number in 03XXXXXXXXX format.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const user = await authApi.guestCheckout({ fullName, phone: localPhone });
      await queryClient.cancelQueries({ queryKey: ['auth-user'] });
      queryClient.setQueryData(['auth-user'], user);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start guest checkout. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) return <button type="button" className="w-full rounded-xl border border-border px-4 py-2.5 text-sm font-semibold" onClick={() => setOpen(true)}>
    Continue with name and phone
  </button>;

  return <form onSubmit={submit} className="space-y-2 rounded-xl border border-border p-3">
    <p className="text-sm font-semibold">Guest checkout</p>
    <p className="text-xs text-muted-foreground">Use this browser to view your guest orders. The shop may call to confirm.</p>
    <label className="grid gap-1 text-sm">Your name
      <input className="min-h-10 rounded-lg border border-border bg-background px-3" autoComplete="name" required minLength={2} maxLength={120}
        value={fullName} onChange={event => setFullName(event.target.value)} />
    </label>
    <label className="grid gap-1 text-sm">Pakistani mobile number
      <input className="min-h-10 rounded-lg border border-border bg-background px-3" type="tel" inputMode="numeric"
        autoComplete="tel" placeholder="03XXXXXXXXX" required maxLength={11} pattern="03[0-9]{9}"
        aria-invalid={phone.length > 0 && !isValidPakistaniMobile(phone)}
        value={phone} onChange={event => setPhone(normalizePakistaniMobileInput(event.target.value))} />
    </label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <button type="submit" disabled={busy} className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
      {busy ? 'Starting checkout…' : 'Continue as guest'}
    </button>
  </form>;
}
