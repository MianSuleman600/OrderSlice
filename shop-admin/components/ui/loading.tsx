import type { ComponentProps } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg';

const SPINNER_SIZE_CLASS: Record<SpinnerSize, string> = {
  xs: 'size-3',
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-10',
};

interface LoadingSpinnerProps extends Omit<ComponentProps<typeof Loader2>, 'size'> {
  size?: SpinnerSize;
}

export function LoadingSpinner({
  size = 'sm',
  className,
  ...props
}: LoadingSpinnerProps) {
  return (
    <Loader2
      aria-hidden="true"
      className={cn('animate-spin', SPINNER_SIZE_CLASS[size], className)}
      {...props}
    />
  );
}

interface LoadingInlineProps {
  label?: string;
  size?: SpinnerSize;
  className?: string;
  spinnerClassName?: string;
  textClassName?: string;
}

export function LoadingInline({
  label = 'Loading...',
  size = 'sm',
  className,
  spinnerClassName,
  textClassName,
}: LoadingInlineProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2', className)}
    >
      <LoadingSpinner size={size} className={spinnerClassName} />
      <span className={cn('text-sm text-muted-foreground', textClassName)}>{label}</span>
    </span>
  );
}

interface LoadingStateProps {
  label?: string;
  description?: string;
  size?: SpinnerSize;
  className?: string;
  spinnerClassName?: string;
}

export function LoadingState({
  label = 'Loading...',
  description,
  size = 'lg',
  className,
  spinnerClassName,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center gap-3 text-center', className)}
    >
      <LoadingSpinner size={size} className={cn('text-primary', spinnerClassName)} />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

interface ButtonLoadingContentProps {
  label: string;
  className?: string;
  spinnerClassName?: string;
}

export function ButtonLoadingContent({
  label,
  className,
  spinnerClassName,
}: ButtonLoadingContentProps) {
  return (
    <span className={cn('inline-flex items-center', className)}>
      <LoadingSpinner size="sm" className={cn('mr-2', spinnerClassName)} />
      <span>{label}</span>
    </span>
  );
}

interface SuspenseFallbackProps {
  label?: string;
  className?: string;
  minHeightClassName?: string;
}

export function SuspenseFallback({
  label = 'Loading...',
  className,
  minHeightClassName = 'min-h-[320px]',
}: SuspenseFallbackProps) {
  return (
    <LoadingState
      label={label}
      size="md"
      className={cn(minHeightClassName, className)}
      spinnerClassName="text-muted-foreground"
    />
  );
}
