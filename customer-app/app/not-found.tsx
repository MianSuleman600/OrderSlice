import Link from 'next/link';
import { Pizza, Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <Pizza className="h-16 w-16 text-muted-foreground/30" />
      <h1 className="text-6xl font-black text-foreground">404</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        This page doesn&apos;t exist. Maybe it was eaten?
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
      >
        <Home className="h-4 w-4" /> Go Home
      </Link>
    </div>
  );
}
