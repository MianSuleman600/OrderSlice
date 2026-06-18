'use client';

import { useState, useEffect } from 'react';
import {
  HandCoins, Loader2, Check, TriangleAlert, Landmark, AlertCircle,
  Smartphone, CreditCard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { paymentService } from '@/src/features/payments/services/paymentService';
import { formatPKR } from '@/src/features/home/utils/currency';
import { loadPayoutAccount } from './PaymentSettingsPage';
import type { PayoutAccount } from '@/src/features/payments/types';

type WithdrawMethod = 'bank' | 'jazzcash' | 'easypaisa';

interface PayoutRequestFormProps {
  onSuccess?: () => void;
  availableBalance?: number;
}

const METHOD_ICONS: Record<WithdrawMethod, React.ElementType> = {
  bank: Landmark,
  jazzcash: Smartphone,
  easypaisa: CreditCard,
};

const METHOD_LABELS: Record<WithdrawMethod, string> = {
  bank: 'Bank Transfer',
  jazzcash: 'JazzCash Wallet',
  easypaisa: 'EasyPaisa Wallet',
};

export default function PayoutRequestForm({ onSuccess, availableBalance = 0 }: PayoutRequestFormProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<WithdrawMethod>('bank');
  const [showConfirm, setShowConfirm] = useState(false);
  const [savedAccount, setSavedAccount] = useState<PayoutAccount | null>(null);

  useEffect(() => {
    setSavedAccount(loadPayoutAccount());
  }, [open]);

  const MIN_PAYOUT = 1000;
  const numAmount = parseFloat(amount) || 0;

  // Determine if chosen method has a valid saved account
  const hasBank = !!(savedAccount?.bankAccountName && savedAccount?.bankAccountNumber && savedAccount?.bankName);
  const hasJazzcash = !!(savedAccount?.jazzcashNumber);
  const hasEasypaisa = !!(savedAccount?.easypaisaNumber);

  const methodAvailable: Record<WithdrawMethod, boolean> = {
    bank: hasBank,
    jazzcash: hasJazzcash,
    easypaisa: hasEasypaisa,
  };

  const currentMethodOk = methodAvailable[method];

  // Build payout request fields from selected method
  function buildPayoutFields() {
    if (method === 'bank') {
      return {
        bankAccountName: savedAccount!.bankAccountName,
        bankName: savedAccount!.bankName,
        bankAccountNumber: savedAccount!.bankAccountNumber,
        bankCode: savedAccount!.bankCode || undefined,
      };
    }
    if (method === 'jazzcash') {
      return {
        bankAccountName: savedAccount!.bankAccountName || 'Account Holder',
        bankName: 'JazzCash',
        bankAccountNumber: savedAccount!.jazzcashNumber!,
      };
    }
    return {
      bankAccountName: savedAccount!.bankAccountName || 'Account Holder',
      bankName: 'EasyPaisa',
      bankAccountNumber: savedAccount!.easypaisaNumber!,
    };
  }

  function getAccountPreview() {
    if (method === 'bank' && hasBank) {
      return { label: savedAccount!.bankAccountName, sub: `${savedAccount!.bankName} · ${savedAccount!.bankAccountNumber}` };
    }
    if (method === 'jazzcash' && hasJazzcash) {
      return { label: 'JazzCash Wallet', sub: savedAccount!.jazzcashNumber! };
    }
    if (method === 'easypaisa' && hasEasypaisa) {
      return { label: 'EasyPaisa Wallet', sub: savedAccount!.easypaisaNumber! };
    }
    return null;
  }

  const handleSubmitClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMethodOk) {
      toast.error('Please save your payout account details first (go to Payout Account settings)');
      return;
    }
    if (!amount || numAmount < MIN_PAYOUT) {
      toast.error(`Minimum withdrawal is ${formatPKR(MIN_PAYOUT)}`);
      return;
    }
    if (numAmount > availableBalance) {
      toast.error(`Your available balance is ${formatPKR(availableBalance)}`);
      return;
    }
    setShowConfirm(true);
  };

  const handleConfirmWithdraw = async () => {
    setShowConfirm(false);
    setSaving(true);
    try {
      await paymentService.requestPayout({
        amount: numAmount,
        ...buildPayoutFields(),
        notes: method !== 'bank' ? `Wallet withdrawal via ${METHOD_LABELS[method]}` : undefined,
      });
      toast.success('Withdrawal request submitted. Admin will process it within 1–2 business days.');
      setOpen(false);
      setAmount('');
      onSuccess?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const preview = getAccountPreview();

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        size="lg"
        className="h-12 rounded-xl font-bold text-base gap-2 w-full sm:w-auto shadow-lg"
        disabled={availableBalance < MIN_PAYOUT}
        title={availableBalance < MIN_PAYOUT ? `Minimum withdrawal is ${formatPKR(MIN_PAYOUT)}` : undefined}
      >
        <HandCoins className="h-5 w-5" />
        Withdraw Funds
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmitClick}
      className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 animate-in slide-in-from-top-2 duration-200"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-foreground">Withdraw Funds</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Available: <span className="font-bold text-emerald-600">{formatPKR(availableBalance)}</span>
            <span className="ml-2 text-muted-foreground/60">· Min {formatPKR(MIN_PAYOUT)}</span>
          </p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted-foreground hover:text-foreground font-medium">
          Cancel
        </button>
      </div>

      {/* Withdrawal method selector */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
          Withdrawal Method
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['bank', 'jazzcash', 'easypaisa'] as WithdrawMethod[]).map((m) => {
            const Icon = METHOD_ICONS[m];
            const available = methodAvailable[m];
            const active = method === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                disabled={!available}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-[10px] font-black uppercase tracking-wide transition-all ${
                  active
                    ? 'border-primary bg-primary/5 text-primary'
                    : available
                    ? 'border-border bg-muted/30 text-muted-foreground hover:border-primary/40 hover:text-foreground'
                    : 'border-border/50 bg-muted/10 text-muted-foreground/40 cursor-not-allowed opacity-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="leading-tight text-center">{METHOD_LABELS[m].replace(' ', '\n')}</span>
                {!available && <span className="text-[8px] normal-case font-normal">Not set up</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Account preview */}
      {preview ? (
        <div className="rounded-xl border border-border bg-muted/40 p-3 flex items-start gap-2.5">
          {method === 'bank' ? (
            <Landmark className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          ) : (
            <Smartphone className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground">{preview.label}</p>
            <p className="text-[10px] text-muted-foreground font-mono truncate">{preview.sub}</p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-xs font-medium text-amber-800">
            No {METHOD_LABELS[method].toLowerCase()} linked. Go to <strong>Payout Account</strong> settings to add it.
          </p>
        </div>
      )}

      {/* Amount */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Amount to withdraw</label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">₨</span>
          <Input
            type="number"
            min={MIN_PAYOUT}
            max={availableBalance}
            step="100"
            placeholder="5000"
            className="h-14 rounded-xl bg-muted/30 font-black text-xl pl-10"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
        </div>
        <p className="text-[10px] text-muted-foreground ml-1">Min {formatPKR(MIN_PAYOUT)} · Max {formatPKR(availableBalance)}</p>
      </div>

      <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3">
        <p className="text-xs font-medium text-amber-800">
          {method === 'bank'
            ? 'Funds will be sent to your linked bank account via IBFT within 1–2 business days.'
            : `Admin will send funds to your ${METHOD_LABELS[method]} within 1–2 business days.`}
        </p>
      </div>

      <Button type="submit" className="w-full h-12 rounded-xl font-bold text-base" disabled={saving || !currentMethodOk}>
        {saving ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Check className="h-5 w-5 mr-2" />}
        {saving ? 'Submitting...' : 'Submit Withdrawal Request'}
      </Button>

      {/* Confirm dialog */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <TriangleAlert className="h-5 w-5 text-amber-500" /> Confirm Withdrawal
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  You are withdrawing <strong className="text-foreground">{formatPKR(numAmount)}</strong> via{' '}
                  <strong className="text-foreground">{METHOD_LABELS[method]}</strong> to:
                </p>
                <div className="rounded-lg bg-muted p-3 text-xs font-medium text-foreground space-y-0.5">
                  {preview && (
                    <>
                      <p>{preview.label}</p>
                      <p className="font-mono text-muted-foreground">{preview.sub}</p>
                    </>
                  )}
                </div>
                <p>Admin will review and transfer within 1–2 business days.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmWithdraw}>Confirm Withdrawal</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
