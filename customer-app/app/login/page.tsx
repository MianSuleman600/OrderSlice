'use client';

import { useEffect, useRef } from 'react';
import { loginReturnPath } from '@/lib/loginReturnPath';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthModal } from '@/src/providers/AuthModalProvider';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { showAuthModal } = useAuthModal();
  const next = searchParams.get('next') || '/';
  const started = useRef(false);

  useEffect(() => {
    // Guard against StrictMode double-invoke re-opening the modal.
    if (started.current) return;
    started.current = true;

    // Render the auth UI first and only navigate AFTER successful auth so the
    // ?next= deep-link round-trips correctly. showAuthModal resolves on both
    // success and dismiss, so we check the auth-user cache before redirecting.
    showAuthModal('login').then(() => {
      if (queryClient.getQueryData(['auth-user'])) {
        router.replace(loginReturnPath(next, window.location.origin));
      } else {
        router.replace('/');
      }
    });
  }, [next, queryClient, router, showAuthModal]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}
