'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthModal } from '@/src/providers/AuthModalProvider';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showAuthModal } = useAuthModal();
  const next = searchParams.get('next') || '/';

  useEffect(() => {
    showAuthModal('login');
    router.replace(next);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}
