'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/apiClient';

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const completeLogin = async () => {
      const params = new URLSearchParams(window.location.search);
      const rawNext = params.get('next') || '/';
      let next = '/';
      if (rawNext.startsWith('/') && !rawNext.startsWith('//')) {
        try {
          const target = new URL(rawNext, window.location.origin);
          if (target.origin === window.location.origin && !target.pathname.startsWith('//')) {
            next = target.pathname + target.search + target.hash;
          }
        } catch { /* Invalid return path. Use the home page. */ }
      }

      const hash = window.location.hash.startsWith('#')
        ? window.location.hash.substring(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(hash);

      const oauthError =
        hashParams.get('error_description') ||
        hashParams.get('error') ||
        params.get('error_description') ||
        params.get('error');

      if (oauthError) {
        if (!cancelled) setErrorMsg(oauthError);
        return;
      }

      const accessToken = hashParams.get('access_token');
      if (!accessToken) {
        if (!cancelled) {
          setErrorMsg('No access token returned from Google sign-in. Please check Supabase Redirect URLs.');
        }
        return;
      }

      const refreshToken = hashParams.get('refresh_token') ?? '';
      const payload = decodeJwtPayload(accessToken);
      const email = typeof payload?.email === 'string' ? payload.email : undefined;
      const metadata = payload?.user_metadata as Record<string, unknown> | undefined;
      const fullName =
        typeof metadata?.full_name === 'string'
          ? metadata.full_name
          : typeof metadata?.name === 'string'
            ? metadata.name
            : undefined;

      // Clean URL — remove hash fragment
      window.history.replaceState({}, '', window.location.pathname);

      try {
        await apiClient.post('/auth/social-login', {
          provider: 'google',
          accessToken,
          refreshToken,
          email,
          fullName,
        });
        if (cancelled) return;
        await queryClient.invalidateQueries({ queryKey: ['auth-user'] });
        router.replace(next);
      } catch (err: unknown) {
        if (cancelled) return;
        const apiMessage =
          (err as { response?: { data?: { message?: string; error?: { message?: string } } } })
            ?.response?.data?.error?.message ??
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setErrorMsg(apiMessage || 'Sign in failed. Please try again.');
      }
    };

    void Promise.resolve().then(completeLogin);

    return () => {
      cancelled = true;
    };
  }, [router, queryClient]);

  if (errorMsg) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4" suppressHydrationWarning>
        <div className="max-w-sm text-center space-y-3">
          <p className="text-destructive font-semibold">Sign in failed</p>
          <p className="text-xs text-muted-foreground">{errorMsg}</p>
          <button
            type="button"
            onClick={() => router.replace('/')}
            className="mt-2 inline-block text-sm font-semibold text-primary underline"
          >
            Back to home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4" suppressHydrationWarning>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      <p className="text-sm text-muted-foreground">Completing sign in...</p>
    </div>
  );
}
