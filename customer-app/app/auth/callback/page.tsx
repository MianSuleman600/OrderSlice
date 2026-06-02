'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

export default function AuthCallbackPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'loading' | 'error'>('loading');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next') || '/';

    // Implicit flow — tokens are in URL hash fragment (#access_token=...)
    const hash = window.location.hash.substring(1);
    const hashParams = new URLSearchParams(hash);
    const accessToken = hashParams.get('access_token');

    if (!accessToken) {
      console.error('No access token in URL hash');
      setStatus('error');
      return;
    }

    const refreshToken = hashParams.get('refresh_token') ?? '';

    // Extract user info from JWT payload
    let email: string | undefined;
    let fullName: string | undefined;
    try {
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      email = payload.email;
      fullName = payload.user_metadata?.full_name ?? payload.user_metadata?.name;
    } catch { /* backend will fetch from Supabase */ }

    // Decode URI components
    const decodedEmail = email ? decodeURIComponent(email) : undefined;
    const decodedName = fullName ? decodeURIComponent(fullName) : undefined;

    // Clean URL — remove hash fragment
    window.history.replaceState({}, '', window.location.pathname);

    // Exchange for backend session
    fetch('/api/v1/customer/auth/social-login', {
      method: 'POST',
      credentials: 'include', // accept the backend's HttpOnly Set-Cookie
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'google',
        accessToken,
        refreshToken,
        email: decodedEmail,
        fullName: decodedName,
      }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        // The backend sets the session via an HttpOnly Set-Cookie (sent because
        // credentials are included). We can't (and shouldn't) read or set that
        // cookie from JS, so we just invalidate the auth-user query to re-fetch
        // the now-authenticated session, then continue.
        await queryClient.invalidateQueries({ queryKey: ['auth-user'] });
        router.replace(next);
      })
      .catch((err) => {
        console.error('Backend exchange failed:', err);
        setStatus('error');
      });
  }, [router, queryClient]);

  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center" suppressHydrationWarning>
        <div className="text-center">
          <p className="text-destructive font-semibold">Sign in failed</p>
          <button onClick={() => router.replace('/')} className="mt-2 text-sm text-primary underline">
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center" suppressHydrationWarning>
      <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      <p className="mt-4 text-sm text-muted-foreground">Completing sign in...</p>
    </div>
  );
}
