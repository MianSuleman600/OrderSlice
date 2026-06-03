'use client';

import { ReactNode, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import AdminLayoutShell from '@/layouts/AdminLayoutShell';
import { LoadingState } from '@/components/ui/loading';
import { LoginForm } from '@/features/auth';
import { useAdminSession } from '@/hooks/useAdminAuth';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useRealtimeInvalidation } from '@/hooks/useRealtimeInvalidation';
import { connectSocket, disconnectSocket } from '@/lib/socket';

/**
 * Routes that must render WITHOUT an admin session (e.g. a user clicking an
 * emailed password-reset link is by definition logged out).
 */
const PUBLIC_ROUTES = ['/admin/reset-password'];

function AuthenticatedShell({ children }: { children: ReactNode }) {
  useRealtimeInvalidation();

  useEffect(() => {
    connectSocket();
    return () => disconnectSocket();
  }, []);

  return <AdminLayoutShell>{children}</AdminLayoutShell>;
}

export default function AdminAuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data, isLoading } = useAdminSession();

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
  if (!data || (data.role as string) !== 'admin') {
    return <LoginForm />;
  }

  return (
    <ErrorBoundary>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </ErrorBoundary>
  );
}
