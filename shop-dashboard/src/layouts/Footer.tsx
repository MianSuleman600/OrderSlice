'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const pathname = usePathname();
  const helpDeskHref = pathname.startsWith('/dashboard') ? '/dashboard/support' : '/support';

  return (
    <footer className="mt-auto border-t border-border/40 bg-card/50 py-8 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex max-w-screen-2xl flex-col items-center justify-between gap-6 px-6 md:flex-row">
        <div className="flex flex-col items-center gap-1 md:items-start">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black uppercase tracking-tighter text-foreground">
              ORDER <span className="italic text-primary">SLICE</span>
            </h2>
            <div className="h-1 w-1 rounded-full bg-muted-foreground/30" />
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
              &copy; {currentYear}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 md:items-end">
          <div className="flex items-center gap-6 text-[11px] font-bold uppercase tracking-wider">
            <Link
              href="/privacy"
              className="text-muted-foreground decoration-primary underline-offset-4 transition-colors hover:text-primary hover:underline"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="text-muted-foreground decoration-primary underline-offset-4 transition-colors hover:text-primary hover:underline"
            >
              Terms of Service
            </Link>
            <Link
              href={helpDeskHref}
              className="text-muted-foreground decoration-primary underline-offset-4 transition-colors hover:text-primary hover:underline"
            >
              Help Desk
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
