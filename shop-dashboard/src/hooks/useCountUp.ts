'use client';

import { useState, useEffect, useRef } from 'react';

interface UseCountUpOptions {
  end: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  enabled?: boolean;
}

export function useCountUp({
  end,
  duration = 2000,
  suffix = '',
  prefix = '',
  decimals = 0,
  enabled = true,
}: UseCountUpOptions) {
  const [displayValue, setDisplayValue] = useState(prefix + '0' + suffix);
  const elementRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number>(0);
  const animatedRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    if (animatedRef.current) return;

    const element = elementRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        if (animatedRef.current) return;
        animatedRef.current = true;

        const startTime = performance.now();

        const animate = (currentTime: number) => {
          const elapsed = currentTime - startTime;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = eased * end;

          setDisplayValue(
            prefix +
              formatNumber(current, decimals) +
              suffix
          );

          if (progress < 1) {
            rafRef.current = requestAnimationFrame(animate);
          } else {
            setDisplayValue(
              prefix +
                formatNumber(end, decimals) +
                suffix
            );
          }
        };

        rafRef.current = requestAnimationFrame(animate);
        observer.unobserve(element);
      },
      { threshold: 0.3 }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, [end, duration, prefix, suffix, decimals, enabled]);

  return { ref: elementRef, displayValue };
}

function formatNumber(value: number, decimals: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
