'use client';

import Link from 'next/link';

export default function CustomerFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mb-16 mt-auto border-t border-border/40 bg-card/50 py-8 backdrop-blur-sm print:hidden lg:mb-0">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 md:flex-row">
        <div className="flex flex-col items-center gap-1 md:items-start">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Order<span className="text-primary">Slice</span>
            </h2>
            <div className="h-1 w-1 rounded-full bg-muted-foreground/30" />
            <p className="text-[11px] font-medium text-muted-foreground/70">&copy; {currentYear}</p>
          </div>
          <p className="text-[12px] text-muted-foreground/60">
            Powered by OrderSlice for independent shop ordering.
          </p>
        </div>

        <div className="flex items-center gap-6 text-[11px] font-semibold uppercase tracking-wider">
          <Link
            href="/privacy"
            className="text-muted-foreground decoration-primary underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className="text-muted-foreground decoration-primary underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            Terms
          </Link>
          <Link
            href="/support"
            className="text-muted-foreground decoration-primary underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            Help
          </Link>
        </div>
      </div>
    </footer>
  );
}
