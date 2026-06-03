'use client';

// Payment return landing (registered as the gateway "Return URL").
//
// JazzCash / EasyPaisa send the customer's browser here after the hosted
// checkout. The authoritative settlement happens server-side via the IPN
// webhook; this page just normalises the landing and forwards to the canonical
// order page (which confirms via ?txnRef and shows the live payment status).

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

function OrderSuccessInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    // orderId is passed by us; ppmpf_1 is the order ref JazzCash echoes back if
    // the gateway used its pre-registered Return URL (dropping our query string).
    const orderId = searchParams.get('orderId') || searchParams.get('ppmpf_1');

    // Preserve all gateway params (txnRef + pp_* etc.) so the order page can
    // confirm the transaction.
    const qs = searchParams.toString();

    if (orderId) {
      router.replace(`/orders/${orderId}${qs ? `?${qs}` : ''}`);
    } else {
      router.replace('/orders');
    }
  }, [router, searchParams]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
      <div>
        <h1 className="text-lg font-semibold">Finalizing your payment…</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Please wait while we confirm your transaction. Don&apos;t close this window.
        </p>
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      }
    >
      <OrderSuccessInner />
    </Suspense>
  );
}
