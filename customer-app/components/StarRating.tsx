'use client';

import { useState, type KeyboardEvent } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

type StarRatingProps = {
  rating: number;
  onChange?: (rating: number) => void;
  size?: number;
  readonly?: boolean;
};

export default function StarRating({ rating, onChange, size = 20, readonly = false }: StarRatingProps) {
  const [hovered, setHovered] = useState(0);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, star: number) => {
    if (readonly || !onChange) return;
    // Arrow keys move the selection between the radio options (1–5).
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(5, (rating || star) + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(1, (rating || star) - 1));
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Rating"
      className="flex items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const checked = star === rating;
        const filled = star <= (hovered || rating);
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={readonly}
            // Only the selected star (or the first when nothing is selected yet)
            // stays in the tab order; arrow keys move within the group.
            tabIndex={readonly ? -1 : checked || (rating === 0 && star === 1) ? 0 : -1}
            onClick={() => onChange?.(star)}
            onKeyDown={(e) => handleKeyDown(e, star)}
            onMouseEnter={() => !readonly && setHovered(star)}
            onMouseLeave={() => !readonly && setHovered(0)}
            className={cn(
              'transition-all',
              readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110 active:scale-90'
            )}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
          >
            <Star
              size={size}
              className={cn(
                'transition-colors',
                filled
                  ? 'fill-yellow-400 text-yellow-400'
                  : 'fill-neutral-200 text-neutral-200 dark:fill-neutral-700 dark:text-neutral-700'
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
