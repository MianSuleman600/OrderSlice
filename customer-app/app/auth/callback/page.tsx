'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import apiClient from '@/lib/apiClient';
import { GOOGLE_RETURN_PATH_KEY, loginReturnPath } from '@/lib/loginReturnPath';

async function finishGoogleSignIn() {
  const url = new URL(window.location.href);
  let savedReturnPath: string | null = null;
  try {
    savedReturnPath = sessionStorage.getItem(GOOGLE_RETURN_PATH_KEY);
    sessionStorage.removeItem(GOOGLE_RETURN_PATH_KEY);
  } catch { /* Browser storage may be unavailable. */ }

  const next = loginReturnPath(savedReturnPath ?? url.searchParams.get('next'), url.origin);
  const tokens = new URLSearchParams(url.hash.slice(1));
  const accessToken = tokens.get('access_token');
  const refreshToken = tokens.get('refresh_token');
  const rejected = [url.searchParams, tokens].some(params => params.has('error') || params.has('error_description'));
  window.history.replaceState(null, '', url.pathname);

  if (rejected || !accessToken || !refreshToken) return { ok: false, next };
  try {
    await apiClient.post('/auth/social-login', { provider: 'google', accessToken, refreshToken });
    return { ok: true, next };
  } catch {
    return { ok: false, next };
  }
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const exchange = useRef<ReturnType<typeof finishGoogleSignIn> | null>(null);

  useEffect(() => {
    let active = true;
    // The effect can restart in development. Both runs share one exchange.
    exchange.current ??= finishGoogleSignIn();
    void exchange.current.then(async ({ ok, next }) => {
      if (!active) return;
      if (ok) {
        await queryClient.invalidateQueries({ queryKey: ['auth-user'] });
        if (active) router.replace(next);
        return;
      }
      toast.error('Google sign-in could not be completed. Please try again.');
      router.replace('/cart?signin=google-failed');
    });
    return () => { active = false; };
  }, [router, queryClient]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4" role="status">
      <div aria-hidden="true" className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      <p className="text-sm text-muted-foreground">Completing sign in…</p>
    </div>
  );
}
