'use client';

import { useEffect } from 'react';

/**
 * Safety net for Supabase OAuth (Google) sign-in.
 *
 * Supabase returns the session tokens in the URL hash (#access_token=…). They
 * are supposed to land on `/auth/callback`, but if the exact callback URL isn't
 * in the project's "Redirect URLs" allow-list, Supabase falls back to the Site
 * URL (usually the root `/`) — leaving the tokens stranded and the user not
 * logged in. This catches that case anywhere in the app and forwards the hash
 * to the callback handler, which exchanges it for a backend session.
 */
export default function OAuthHashCatcher() {
  useEffect(() => {
    if (window.location.pathname.startsWith('/auth/callback')) return;

    const hash = window.location.hash;
    const search = window.location.search;
    const hasHashAuth = hash.includes('access_token=') || hash.includes('error_description=');
    const hasSearchAuth = search.includes('error_description=');

    if (hasHashAuth || hasSearchAuth) {
      window.location.replace(`/auth/callback${search}${hash}`);
    }
  }, []);

  return null;
}
