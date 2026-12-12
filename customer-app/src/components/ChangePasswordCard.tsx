'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, LockKeyhole, X } from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_RULES,
  validatePassword,
} from '@/src/lib/passwordPolicy';

type FieldErrors = {
  current?: string;
  next?: string;
  confirm?: string;
  form?: string;
};

function validate(current: string, next: string, confirm: string): FieldErrors {
  const errors: FieldErrors = {};

  if (!current) errors.current = 'Enter your current password';

  if (!next) {
    errors.next = 'Enter a new password';
  } else {
    const policyError = validatePassword(next);
    if (policyError) {
      errors.next = policyError;
    } else if (next === current) {
      errors.next = 'New password must be different from your current password';
    }
  }

  if (!confirm) errors.confirm = 'Confirm your new password';
  else if (next && confirm !== next) errors.confirm = 'Passwords do not match';

  return errors;
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  error,
  disabled,
  autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  error?: string | undefined;
  disabled: boolean;
  autoFocus?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs font-semibold text-foreground/70">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          maxLength={PASSWORD_MAX_LENGTH}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-xl border bg-background px-4 py-3 pr-12 text-sm text-foreground outline-none transition focus:ring-2 disabled:opacity-60 ${
            error
              ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
              : 'border-border/50 focus:border-primary focus:ring-primary/20'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground/60 transition hover:text-foreground"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ChangePasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const {
    changePasswordAsync,
    setPasswordAsync,
    isChangingPassword,
    isSettingPassword,
  } = useAuth();

  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<() => void>(() => {});

  const passedRules = PASSWORD_RULES.filter((rule) => rule.test(next)).length;
  const busy = isChangingPassword || isSettingPassword;

  const reset = useCallback(() => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setErrors({});
  }, []);

  const close = useCallback(() => {
    if (isChangingPassword) return;
    setOpen(false);
    reset();
  }, [isChangingPassword, reset]);

  // Keep the latest close() for the document-level key handler.
  useEffect(() => {
    closeRef.current = close;
  }, [close]);

  // Lock background scrolling while the dialog is open.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Escape to close + trap Tab focus inside the dialog.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      if (focusable.length === 0) return;

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validate(current, next, confirm);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await changePasswordAsync({ oldPassword: current, newPassword: next });
      // The API revoked every session and the hook redirects to /login.
      setOpen(false);
      reset();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not update password.';
      if (/current password/i.test(message)) setErrors({ current: message });
      else setErrors({ form: message });
    }
  };

  const handleSetPassword = async () => {
    try {
      await setPasswordAsync();
    } catch {
      // Toast is shown by the hook.
    }
  };

  if (!hasPassword) {
    return (
      <div className="rounded-[22px] border border-border/60 bg-card p-5 shadow-soft">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFEBE4] text-[#FF7622]">
              <LockKeyhole className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-[17px] font-bold text-foreground">Password &amp; Security</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                You sign in with Google. Set a password to also sign in with your email.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSetPassword}
            disabled={busy}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
          >
            {isSettingPassword ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Sending…
              </>
            ) : (
              'Set a password'
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-[22px] border border-border/60 bg-card p-5 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFEBE4] text-[#FF7622]">
              <LockKeyhole className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-[17px] font-bold text-foreground">Password &amp; Security</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Change the password you use to sign in.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              reset();
              setOpen(true);
            }}
            className="shrink-0 rounded-xl border border-border px-3.5 py-2 text-xs font-bold text-foreground transition hover:bg-muted"
          >
            Change
          </button>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-title"
        >
          <div
            ref={dialogRef}
            className="w-full max-w-md rounded-[24px] border border-border bg-card p-6 shadow-lift"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFEBE4] text-[#FF7622]">
                  <LockKeyhole className="h-5 w-5" />
                </span>
                <div>
                  <h3 id="change-password-title" className="font-display text-lg font-bold text-foreground">
                    Change password
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    You&apos;ll be signed out on all devices afterwards.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={close}
                disabled={isChangingPassword}
                aria-label="Close"
                className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {errors.form && (
                <div
                  role="alert"
                  className="rounded-xl bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
                >
                  {errors.form}
                </div>
              )}

              <PasswordField
                id="current-password"
                label="Current password"
                value={current}
                onChange={setCurrent}
                autoComplete="current-password"
                error={errors.current}
                disabled={isChangingPassword}
                autoFocus
              />

              <div className="space-y-1">
                <PasswordField
                  id="new-password"
                  label="New password"
                  value={next}
                  onChange={setNext}
                  autoComplete="new-password"
                  error={errors.next}
                  disabled={isChangingPassword}
                />
                {next.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${(passedRules / PASSWORD_RULES.length) * 100}%` }}
                      />
                    </div>
                    <ul className="grid gap-1 text-[11px] text-muted-foreground">
                      {PASSWORD_RULES.map((rule) => {
                        const passed = rule.test(next);
                        return (
                          <li key={rule.id} className={passed ? 'font-semibold text-emerald-600' : undefined}>
                            {passed ? '✓' : '•'} {rule.label}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>

              <PasswordField
                id="confirm-password"
                label="Confirm new password"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
                error={errors.confirm}
                disabled={isChangingPassword}
              />

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={close}
                  disabled={isChangingPassword}
                  className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-foreground transition hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                >
                  {isChangingPassword ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Updating…
                    </>
                  ) : (
                    'Update password'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
