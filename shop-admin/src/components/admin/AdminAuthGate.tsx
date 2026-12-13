'use client';

import { ReactNode, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { adminHome, canViewAdminPage, type AdminAccess } from '@/lib/adminAccess';
import AdminLayoutShell from '@/layouts/AdminLayoutShell';
import { LoadingState } from '@/components/ui/loading';
import { LoginForm } from '@/features/auth';
import { useAdminSession } from '@/hooks/useAdminAuth';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useRealtimeInvalidation } from '@/hooks/useRealtimeInvalidation';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import { useAdminActivity } from '@/hooks/useAdminActivity';
import AdminReauthDialog from '@/features/auth/components/AdminReauthDialog';

/**
 * Routes that must render WITHOUT an admin session (e.g. a user clicking an
 * emailed password-reset link is by definition logged out).
 */
const PUBLIC_ROUTES = ['/admin/reset-password'];

function AuthenticatedShell({ children, access }: { children: ReactNode; access: AdminAccess }) {
  useRealtimeInvalidation();
  useAdminActivity();

  useEffect(() => {
    if (access !== "platform") return;
    connectSocket();
    return () => disconnectSocket();
  }, [access]);

  return <AdminLayoutShell>{children}<AdminReauthDialog /></AdminLayoutShell>;
}

export default function AdminAuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data, isLoading, isError } = useAdminSession();

  // Public routes render outside the auth gate so logged-out users can reach them.
  if (pathname && PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <LoadingState label="Checking admin session..." />
      </div>
    );
  }

  // Require an authenticated session AND the admin role before rendering the shell.
  // (role is typed as the literal 'admin'; cast to compare the runtime value.)
  if (isError || data?.role !== 'admin' || !data.adminAccess) {
    return <LoginForm />;
  }

  const access = data.adminAccess;

  return (
    <ErrorBoundary>
      <AuthenticatedShell access={access}>
        {canViewAdminPage(access, pathname) ? children : (
          <div className="rounded-xl border bg-card p-6">
            <h1 className="text-xl font-semibold">Access restricted</h1>
            <p className="mt-2 text-sm text-muted-foreground">Your admin role has access to the sections listed in the sidebar.</p>
            <Link href={adminHome(access)} className="mt-4 inline-block font-medium text-primary underline">Go to your dashboard</Link>
          </div>
        )}
      </AuthenticatedShell>
    </ErrorBoundary>
  );
}
