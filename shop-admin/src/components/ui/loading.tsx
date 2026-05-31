import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function LoadingSpinner({
  className,
  size = 'md',
}: {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClassName = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return <Loader2 className={cn('animate-spin', sizeClassName, className)} />;
}

export function LoadingInline({
  label = 'Loading...',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2', className)}
    >
      <LoadingSpinner size="sm" />
      <span className="text-sm text-muted-foreground">{label}</span>
    </span>
  );
}

export function LoadingState({
  label = 'Loading...',
  description,
  className,
}: {
  label?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center gap-3 text-center', className)}
    >
      <LoadingSpinner size="lg" className="text-primary" />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
    </div>
  );
}
