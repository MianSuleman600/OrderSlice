'use client';

import { ReactNode, useEffect } from 'react';
import AdminLayoutShell from '@/layouts/AdminLayoutShell';
import { LoadingState } from '@/components/ui/loading';
import { LoginForm } from '@/features/auth';
import { useAdminSession } from '@/hooks/useAdminAuth';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useRealtimeInvalidation } from '@/hooks/useRealtimeInvalidation';
import { connectSocket, disconnectSocket } from '@/lib/socket';

function AuthenticatedShell({ children }: { children: ReactNode }) {
  useRealtimeInvalidation();

  useEffect(() => {
    connectSocket();
    return () => disconnectSocket();
  }, []);

  return <AdminLayoutShell>{children}</AdminLayoutShell>;
}

export default function AdminAuthGate({ children }: { children: ReactNode }) {
  const { data, isLoading } = useAdminSession();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <LoadingState label="Checking admin session..." />
      </div>
    );
  }

  if (!data) {
    return <LoginForm />;
  }

  return (
    <ErrorBoundary>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </ErrorBoundary>
  );
}
