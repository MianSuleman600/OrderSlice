'use client';

import { useEffect, useState } from 'react';
import { Loader2, LogOut, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';

export default function SignOutAllDevicesCard() {
  const { logout, isLoggingOut } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoggingOut) setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, isLoggingOut]);

  const handleConfirm = () => {
    // Global scope revokes every refresh token on the server.
    logout('global');
  };

  return (
    <>
      <div className="rounded-[22px] border border-border/60 bg-card p-5 shadow-soft">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground/70">
              <LogOut className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-[17px] font-bold text-foreground">Signed-in devices</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Lost your phone? Sign out of every device and session.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="shrink-0 rounded-xl border border-border px-3.5 py-2 text-xs font-bold text-foreground transition hover:bg-muted"
          >
            Sign out of all devices
          </button>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sign-out-all-title"
        >
          <div className="w-full max-w-md rounded-[24px] border border-border bg-card p-6 shadow-lift">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground/70">
                  <ShieldAlert className="h-5 w-5" />
                </span>
                <div>
                  <h3 id="sign-out-all-title" className="font-display text-lg font-bold text-foreground">
                    Sign out everywhere?
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Every phone, tablet and browser will need to sign in again.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={isLoggingOut}
                aria-label="Close"
                className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={isLoggingOut}
                className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-foreground transition hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isLoggingOut}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
              >
                {isLoggingOut ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Signing out…
                  </>
                ) : (
                  'Sign out everywhere'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
