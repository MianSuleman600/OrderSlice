'use client';

import { motion } from 'framer-motion';
import { PackageCheck } from 'lucide-react';
import { useConfirmDelivery } from '@/features/orders/hooks/useOrders';

/**
 * Lets the customer confirm they received their order once the shop has sent it
 * out ("dispatched") or made it ready for pickup ("ready"). Confirming marks the
 * order delivered, which then reveals the review prompt. (A backend cron also
 * auto-completes orders left on the way too long, as a fallback.)
 */
export default function ConfirmDeliveryCard({ orderId, status }: { orderId: string; status: string }) {
  const confirm = useConfirmDelivery(orderId);

  if (status !== 'dispatched' && status !== 'ready') return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/30"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400">
          <PackageCheck className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
            {status === 'ready' ? 'Picked up your order?' : 'Got your order?'}
          </p>
          <p className="mb-3 text-xs text-emerald-700 dark:text-emerald-400/80">
            Tap below to confirm you received it — then you can leave a review.
          </p>
          <button
            onClick={() => confirm.mutate()}
            disabled={confirm.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <PackageCheck className="h-4 w-4" />
            {confirm.isPending ? 'Confirming…' : "I've received my order"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
