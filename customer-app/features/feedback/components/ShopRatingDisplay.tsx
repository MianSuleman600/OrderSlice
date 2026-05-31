'use client';

import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

type ShopRatingDisplayProps = {
  avgRating: number;
  totalReviews: number;
  onClick?: () => void;
};

export default function ShopRatingDisplay({ avgRating, totalReviews, onClick }: ShopRatingDisplayProps) {
  const hasReviews = totalReviews > 0;

  return (
    <motion.button
      whileTap={onClick ? { scale: 0.95 } : undefined}
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        'flex items-center gap-1.5 text-sm font-semibold text-foreground bg-yellow-50 dark:bg-yellow-950/20 px-3 py-1.5 rounded-full transition-all',
        onClick && 'cursor-pointer hover:bg-yellow-100 dark:hover:bg-yellow-950/40'
      )}
    >
      <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
      {hasReviews ? (
        <span>{avgRating.toFixed(1)} ({formatReviewCount(totalReviews)})</span>
      ) : (
        <span>New</span>
      )}
    </motion.button>
  );
}

function formatReviewCount(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace('.0', '')}k`;
  return `${value}`;
}
