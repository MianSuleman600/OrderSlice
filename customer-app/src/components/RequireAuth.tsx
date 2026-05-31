'use client';

// src/components/RequireAuth.tsx
// Reusable auth-gate wrapper.
//
// USAGE PATTERN A — full-page gate (no nav):
//   <RequireAuth fullPage>
//     <ProtectedContent />
//   </RequireAuth>
//
// USAGE PATTERN B — content-only gate (nav stays visible):
//   <div className="min-h-screen bg-background">
//     <CustomerNavbar />
//     <RequireAuth gateHeading="Sign in to view your cart">
//       <main>…</main>
//     </RequireAuth>
//     <MobileBottomNav />
//   </div>

import type { ReactNode } from 'react';
import { LockKeyhole, LogIn, UserPlus } from 'lucide-react';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useAuthModal } from '@/src/providers/AuthModalProvider';
import { cn } from '@/lib/utils';

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function AuthSkeleton({ fullPage }: { fullPage?: boolean }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-4',
        fullPage ? 'min-h-screen bg-background' : 'min-h-[50vh]',
      )}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="h-14 w-14 animate-pulse rounded-2xl bg-muted" />
        <div className="h-5 w-36 animate-pulse rounded-full bg-muted" />
        <div className="h-4 w-48 animate-pulse rounded-full bg-muted" />
        <div className="h-11 w-32 animate-pulse rounded-full bg-muted" />
      </div>
    </div>
  );
}

// ─── Unauthenticated gate ─────────────────────────────────────────────────────

function UnauthenticatedGate({
  icon: Icon = LockKeyhole,
  heading = 'Sign in to continue',
  body = 'You need an account to access this page.',
  fullPage,
}: {
  icon?: React.ElementType;
  heading?: string;
  body?: string;
  fullPage?: boolean;
}) {
  const { showAuthModal } = useAuthModal();

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-4',
        fullPage ? 'min-h-screen bg-background' : 'min-h-[50vh]',
      )}
    >
      <div className="w-full max-w-sm rounded-3xl border border-border/60 bg-card p-10 text-center shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
          <Icon className="h-8 w-8 text-primary/60" />
        </div>
        <h2 className="text-xl font-bold text-foreground">{heading}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => showAuthModal('login')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[14px] font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 active:scale-[0.98]"
          >
            <LogIn className="h-4 w-4" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => showAuthModal('register')}
            className="inline-flex w-full items-center justify-center rounded-full border border-border/60 bg-background py-3 text-[13px] font-semibold text-foreground transition hover:bg-muted"
          >
            <UserPlus className="mr-2 h-4 w-4" />
            Create an account
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main wrapper ─────────────────────────────────────────────────────────────

interface RequireAuthProps {
  children: ReactNode;
  /** When true, the skeleton/gate fills the whole viewport with its own bg */
  fullPage?: boolean;
  /** Icon in the unauthenticated gate */
  gateIcon?: React.ElementType;
  /** Heading in the unauthenticated gate */
  gateHeading?: string;
  /** Body text in the unauthenticated gate */
  gateBody?: string;
}

export default function RequireAuth({
  children,
  fullPage = false,
  gateIcon,
  gateHeading,
  gateBody,
}: RequireAuthProps) {
  const { isLoading, isAuthenticated } = useCustomer();

  if (isLoading) {
    return <AuthSkeleton fullPage={fullPage} />;
  }

  if (!isAuthenticated) {
    return (
      <UnauthenticatedGate
        icon={gateIcon}
        heading={gateHeading}
        body={gateBody}
        fullPage={fullPage}
      />
    );
  }

  return <>{children}</>;
}
