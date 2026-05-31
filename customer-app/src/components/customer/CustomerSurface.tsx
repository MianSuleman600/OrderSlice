import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function CustomerSurface({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<'section'> & { children: ReactNode }) {
  return (
    <section
      className={cn(
        'rounded-[24px] border border-border/50 bg-card p-4 shadow-[0_12px_32px_rgba(15,23,42,0.05)] sm:p-5',
        className
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function CustomerSectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1">
        {eyebrow ? (
          <p className="text-[11px] font-black uppercase tracking-[0.24em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-lg font-black tracking-tight text-foreground sm:text-[22px]">{title}</h2>
        {description ? (
          <p className="max-w-2xl text-[13px] leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
