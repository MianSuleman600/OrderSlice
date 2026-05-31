'use client';

import { useState } from 'react';
import { HandCoins, Loader2, Check, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { paymentService } from '@/src/features/payments/services/paymentService';
import { formatPKR } from '@/src/features/home/utils/currency';

interface PayoutRequestFormProps {
  onSuccess?: () => void;
  availableBalance?: number;
}

export default function PayoutRequestForm({ onSuccess, availableBalance = 0 }: PayoutRequestFormProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [amount, setAmount] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);

  const handleSubmitClick = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!amount || numAmount < 100) {
      toast.error('Minimum withdrawal is ₨100');
      return;
    }
    if (numAmount > availableBalance) {
      toast.error(`Your balance is ${formatPKR(availableBalance)}`);
      return;
    }
    setShowConfirm(true);
  };

  const handleConfirmWithdraw = async () => {
    const numAmount = parseFloat(amount);
    setShowConfirm(false);
    setSaving(true);
    try {
      await paymentService.requestPayout({ amount: numAmount });
      toast.success('Payout submitted! Admin will review and approve it.');
      setOpen(false);
      setAmount('');
      onSuccess?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} size="lg" className="h-12 rounded-xl font-bold text-base gap-2 w-full sm:w-auto shadow-lg">
        <HandCoins className="h-5 w-5" />
        Withdraw
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmitClick} className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 animate-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-foreground">Withdraw Funds</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Available: <span className="font-bold text-emerald-600">{formatPKR(availableBalance)}</span>
          </p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted-foreground hover:text-foreground font-medium">
          Cancel
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">How much do you want to withdraw?</label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">₨</span>
          <Input
            type="number"
            min="100"
            max={availableBalance}
            step="100"
            placeholder="5000"
            className="h-14 rounded-xl bg-muted/30 font-black text-xl pl-10"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
        </div>
        <p className="text-[10px] text-muted-foreground ml-1">Minimum ₨100, maximum {formatPKR(availableBalance)}</p>
      </div>

      <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3">
        <p className="text-xs font-medium text-amber-800">
          Funds will be sent to your linked payout account. Admin will verify and approve the request.
        </p>
      </div>

      <Button type="submit" className="w-full h-12 rounded-xl font-bold text-base" disabled={saving}>
        {saving ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Check className="h-5 w-5 mr-2" />}
        {saving ? 'Submitting...' : 'Submit Withdrawal'}
      </Button>

      {/* Confirmation dialog */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <TriangleAlert className="h-5 w-5 text-amber-500" /> Confirm Withdrawal
            </AlertDialogTitle>
            <AlertDialogDescription>
              You are about to withdraw <strong>{formatPKR(parseFloat(amount || '0'))}</strong> from your available balance of{' '}
              <strong>{formatPKR(availableBalance)}</strong>. This request will be reviewed by admin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmWithdraw}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
