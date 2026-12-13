'use client';

import { useState, type FormEvent } from 'react';
import { useAdminVerifyMfa } from '@/hooks/useAdminAuth';
import { extractApiCode, extractApiError } from '@/lib/api';
import type { AdminMfa } from '@/features/auth/services/authService';
import { AuthField } from './ui/AuthField';
import { AuthForm } from './ui/AuthForm';

export default function AdminMfaForm({ mfa, onBack }: { mfa: AdminMfa; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [factorId, setFactorId] = useState(mfa.mode === 'enroll' ? mfa.factorId : mfa.factors[0]?.id);
  const verify = useAdminVerifyMfa();
  const enrollment = mfa.mode === 'enroll' ? mfa : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      await verify.mutateAsync({ code, ...(factorId ? { factorId } : {}) });
    } catch (error) {
      setError(extractApiError(error));
      setExpired(extractApiCode(error) === 'ADMIN_MFA_EXPIRED');
      setCode('');
    }
  }

  return (
    <AuthForm
      title={enrollment ? 'Set up your authenticator' : 'Verify your sign-in'}
      subtitle={enrollment ? 'Add OrderSlice Admin in your authenticator app.' : 'Enter the current code from your authenticator app.'}
      onSubmit={submit}
      isSubmitting={verify.isPending}
      submitText="Verify and sign in"
      loadingText="Verifying..."
      footer={<button type="button" className="text-sm text-primary underline" onClick={onBack}>Back to sign in</button>}
    >
      <div className="space-y-4">
        {enrollment && !expired && (
          <div className="space-y-2 text-sm">
            {/* The provider supplies this QR as a data URL; it must stay in the browser. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={enrollment.qrCode} alt="Scan with your authenticator app" width={160} height={160} className="mx-auto bg-white p-2" />
            <details>
              <summary>Enter the setup key manually</summary>
              <code className="break-all select-all">{enrollment.secret}</code>
            </details>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {mfa.mode === 'challenge' && mfa.factors.length > 1 && (
          <label className="block text-sm">
            Authenticator
            <select className="mt-1 block w-full rounded-md border bg-background p-2" value={factorId} onChange={event => setFactorId(event.target.value)}>
              {mfa.factors.map(factor => <option key={factor.id} value={factor.id}>{factor.label}</option>)}
            </select>
          </label>
        )}
        <AuthField id="admin-mfa-code" label="6-digit authenticator code" value={code}
          onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required disabled={expired} />
      </div>
    </AuthForm>
  );
}
