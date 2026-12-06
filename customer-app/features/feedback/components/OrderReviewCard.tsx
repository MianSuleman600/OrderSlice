'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, MessageSquareText, Send } from 'lucide-react';
import { useMyReview, useCreateReview } from '../hooks/useReviews';
import StarRating from '@/components/StarRating';

type OrderReviewCardProps = {
  orderId: string;
  shopId: string;
  status: string;
};

export default function OrderReviewCard({ orderId, shopId, status }: OrderReviewCardProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [showForm, setShowForm] = useState(false);

  const { data: existingReview, isLoading: reviewLoading } = useMyReview(orderId);
  const createReview = useCreateReview();

  const isDelivered = status === 'delivered';
  const alreadyReviewed = !!existingReview;

  const handleSubmit = () => {
    if (rating === 0) return;
    createReview.mutate(
      { orderId, rating, comment: comment.trim() || undefined },
      { onSuccess: () => { setShowForm(false); setRating(0); setComment(''); } }
    );
  };

  if (!isDelivered) return null;

  if (reviewLoading) {
    return (
      <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
        <div className="h-6 w-32 animate-pulse rounded bg-neutral-100" />
      </div>
    );
  }

  if (alreadyReviewed) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-green-100 bg-green-50 p-5 shadow-sm"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-100 text-green-600">
            <Star className="h-5 w-5 fill-current" />
          </div>
          <div>
            <p className="text-sm font-semibold text-green-800">Your Review</p>
            <StarRating rating={existingReview.rating} readonly size={16} />
            {existingReview.comment && (
              <p className="mt-1 text-sm text-green-700">{existingReview.comment}</p>
            )}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm"
    >
      {!showForm ? (
        <button
          onClick={() => setShowForm(true)}
          className="flex w-full items-center gap-3 text-left"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-neutral-900">Rate your experience</p>
            <p className="text-xs text-neutral-500">Tap to leave a review</p>
          </div>
          <Send className="h-4 w-4 text-neutral-300" />
        </button>
      ) : (
        <AnimatePresence>
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-neutral-900">How was your experience?</p>
              <button
                onClick={() => setShowForm(false)}
                className="text-xs font-medium text-neutral-400 hover:text-neutral-600"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              {[
                { emoji: '😞', label: 'Kamzor', stars: 2 },
                { emoji: '😐', label: 'Theek tha', stars: 3 },
                { emoji: '😀', label: 'Zabardast!', stars: 5 },
              ].map((opt) => {
                const active =
                  (opt.stars === 2 && rating > 0 && rating <= 2) ||
                  (opt.stars === 3 && rating === 3) ||
                  (opt.stars === 5 && rating >= 4);
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setRating(opt.stars)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border py-2.5 transition-all active:scale-95 ${
                      active
                        ? 'border-orange-500 bg-orange-50 shadow-xs'
                        : 'border-neutral-200 bg-neutral-50 hover:border-orange-300'
                    }`}
                  >
                    <span className="text-2xl leading-none" role="img" aria-label={opt.label}>
                      {opt.emoji}
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-700">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-center py-1">
              <StarRating rating={rating} onChange={setRating} size={32} />
            </div>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your feedback (optional)"
              maxLength={500}
              rows={3}
              className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-900 placeholder-neutral-400 outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
            />

            <button
              onClick={handleSubmit}
              disabled={rating === 0 || createReview.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
            >
              {createReview.isPending ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {createReview.isPending ? 'Submitting…' : 'Submit Review'}
            </button>
          </motion.div>
        </AnimatePresence>
      )}
    </motion.div>
  );
}
