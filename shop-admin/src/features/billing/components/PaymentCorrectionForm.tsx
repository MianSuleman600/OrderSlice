'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiGet, extractApiCode, extractApiError } from '@/lib/api';

type Payment = { reference: string; amountPaisa: number; currentAmountPaisa: number };
export type PaymentCorrection = {
  reference: string;
  expectedAmountPaisa: number;
  correctedAmountPaisa: number;
  reason: string;
  requestId: string;
};

const currency = new Intl.NumberFormat('en-PK', {
  style: 'currency', currency: 'PKR', minimumFractionDigits: 0, maximumFractionDigits: 2,
});

export default function PaymentCorrectionForm({ path, busy, onSave, onClose }: {
  path: string;
  busy: boolean;
  onSave: (input: PaymentCorrection) => Promise<unknown>;
  onClose: () => void;
}) {
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [review, setReview] = useState<PaymentCorrection | null>(null);
  const previousAttempt = useRef<PaymentCorrection | null>(null);

  const lookup = useMutation({
    mutationFn: (value: string) => apiGet<Payment>(path, { reference: value }),
    onSuccess: result => setAmount((result.currentAmountPaisa / 100).toFixed(2)),
  });
  const payment = lookup.data;

  function lookUpPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    lookup.mutate(reference.trim());
  }

  function reviewCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payment) return;
    const [rupees = '', paisa = ''] = amount.split('.');
    const correctedAmountPaisa = Number(rupees) * 100 + Number(paisa.padEnd(2, '0'));
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(correctedAmountPaisa)
      || correctedAmountPaisa > 100_000_000 || correctedAmountPaisa === payment.currentAmountPaisa) {
      setError('Enter a different amount from PKR 0 to PKR 1,000,000, with up to two decimal places.');
      return;
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason || trimmedReason.length > 500) {
      setError('Enter a reason of up to 500 characters.');
      return;
    }
    const payload = {
      reference: payment.reference, expectedAmountPaisa: payment.currentAmountPaisa,
      correctedAmountPaisa, reason: trimmedReason,
    };
    const previous = previousAttempt.current;
    const requestId = previous?.reference === payload.reference && previous.expectedAmountPaisa === payload.expectedAmountPaisa
      && previous.correctedAmountPaisa === correctedAmountPaisa && previous.reason === trimmedReason
      ? previous.requestId : crypto.randomUUID();
    setError('');
    setReview({ ...payload, requestId });
  }

  async function saveCorrection() {
    if (!review) return;
    previousAttempt.current = review;
    setError('');
    try {
      await onSave(review);
    } catch (failure) {
      setError(extractApiError(failure));
      if (extractApiCode(failure) === 'BILLING_PAYMENT_CHANGED') {
        setReview(null);
        lookup.reset();
      }
    }
  }

  return (
    <section className="space-y-3 border-t pt-4" aria-labelledby="payment-correction-heading">
      <h4 id="payment-correction-heading" className="text-sm font-medium">Correct a recorded payment</h4>
      {!payment && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={lookUpPayment}>
          <div className="space-y-1">
            <Label htmlFor="correction-receipt">Payment reference</Label>
            <Input id="correction-receipt" value={reference} maxLength={100} required disabled={lookup.isPending}
              onChange={event => setReference(event.target.value)} />
          </div>
          <Button type="submit" variant="outline" size="sm" disabled={!reference.trim() || lookup.isPending}>Find payment</Button>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel correction</Button>
        </form>
      )}
      {lookup.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(lookup.error)}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {payment && (
        <p className="text-sm">Receipt <strong>{payment.reference}</strong> · Originally recorded {currency.format(payment.amountPaisa / 100)} · Current amount {currency.format(payment.currentAmountPaisa / 100)}</p>
      )}
      {payment && !review && (
        <form onSubmit={reviewCorrection} className="space-y-2">
          <div className="space-y-1">
            <Label htmlFor="corrected-payment-amount">Corrected total (PKR)</Label>
            <Input id="corrected-payment-amount" inputMode="decimal" value={amount}
              onChange={event => setAmount(event.target.value)} required />
            <p className="text-xs text-muted-foreground">Enter zero if the payment was recorded in error.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="payment-correction-reason">Correction reason</Label>
            <textarea id="payment-correction-reason" value={reason} required maxLength={500}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              onChange={event => setReason(event.target.value)} />
          </div>
          <Button type="submit" size="sm" disabled={busy}>Review correction</Button>
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>Cancel correction</Button>
        </form>
      )}
      {review && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p>Update the recorded total to <strong>{currency.format(review.correctedAmountPaisa / 100)}</strong>.</p>
          <p className="text-muted-foreground">The adjustment changes the billing balance. Any period already started keeps its dates and charge. A shortfall carries forward to renewal.</p>
          <Button size="sm" disabled={busy} onClick={() => void saveCorrection()}>Save correction</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setReview(null)}>Back</Button>
        </div>
      )}
    </section>
  );
}
