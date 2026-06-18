'use client';

import { useState, useEffect } from 'react';
import { Landmark, Smartphone, Loader2, Save, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import type { PayoutAccount } from '@/src/features/payments/types';

const STORAGE_KEY = 'orderslice_payout_account';

export function loadPayoutAccount(): PayoutAccount | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PayoutAccount) : null;
  } catch {
    return null;
  }
}

function savePayoutAccount(account: PayoutAccount) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
}

export default function PaymentSettingsPage() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [account, setAccount] = useState<PayoutAccount>({
    bankAccountName: '',
    bankName: '',
    bankAccountNumber: '',
    bankCode: '',
    jazzcashNumber: '',
    easypaisaNumber: '',
  });

  // Load saved account on mount
  useEffect(() => {
    const existing = loadPayoutAccount();
    if (existing) setAccount(existing);
  }, []);

  const handleSave = async () => {
    if (!account.bankAccountName.trim() || !account.bankAccountNumber.trim() || !account.bankName.trim()) {
      toast.error('Account title, bank name and account number are required');
      return;
    }
    setSaving(true);
    try {
      savePayoutAccount(account);
      setSaved(true);
      toast.success('Payout account saved');
      setTimeout(() => setSaved(false), 3000);
    } catch {
      toast.error('Failed to save — please try again');
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, key: keyof PayoutAccount, placeholder: string, mono = false) => (
    <div className="space-y-1.5">
      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{label}</label>
      <Input
        className={`h-11 rounded-xl bg-muted/30 font-bold ${mono ? 'font-mono' : ''}`}
        placeholder={placeholder}
        value={account[key] ?? ''}
        onChange={(e) => setAccount((p) => ({ ...p, [key]: e.target.value }))}
      />
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      <header className="flex flex-col gap-2 px-1">
        <p className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-2">
          <Landmark className="h-4 w-4" /> Payout Account
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground">
          Link Your Payout Account
        </h1>
        <p className="text-sm font-medium text-muted-foreground max-w-lg">
          Link your bank account where you want to receive your weekly earnings. Admin uses these details to process your withdrawal requests.
        </p>
      </header>

      <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-5 flex items-start gap-3">
        <ShieldCheckIcon />
        <div>
          <p className="text-sm font-bold text-foreground">How withdrawals work</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Customer payments collect in your platform balance. When you request a withdrawal,
            admin verifies and sends the amount to your bank account below. Platform commission (2.2%) is deducted automatically.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Bank Account Section */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-muted p-2.5">
              <Landmark className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Bank Account</h3>
              <p className="text-xs text-muted-foreground">Required — IBAN or account number where payouts will be transferred</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field('Account Title *', 'bankAccountName', 'As per bank records')}
            {field('Bank Name *', 'bankName', 'e.g. HBL, Meezan, Alfalah')}
            {field('IBAN / Account Number *', 'bankAccountNumber', 'PK36HABB0012345678901', true)}
            {field('Branch Code (optional)', 'bankCode', 'e.g. 0012')}
          </div>
        </div>

        {/* Mobile Wallet Section */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-muted p-2.5">
              <Smartphone className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Mobile Wallet (optional)</h3>
              <p className="text-xs text-muted-foreground">If you prefer wallet transfers over bank</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field('JazzCash Number', 'jazzcashNumber', '03XX-XXXXXXX')}
            {field('EasyPaisa Number', 'easypaisaNumber', '03XX-XXXXXXX')}
          </div>
        </div>

        <Button
          className="h-12 w-full sm:w-auto px-8 rounded-xl font-bold bg-primary text-primary-foreground shadow-lg"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : saved ? (
            <CheckCircle2 className="h-4 w-4 mr-2 text-emerald-300" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Account'}
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-muted/30 p-5 space-y-2">
        <p className="text-xs font-bold text-foreground">Important notes</p>
        <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
          <li>Minimum withdrawal request is Rs 1,000</li>
          <li>Platform commission of 2.2% is deducted from your balance</li>
          <li>Withdrawals are reviewed and processed within 1–2 business days</li>
          <li>Make sure your account details are correct — wrong details delay payments</li>
        </ul>
      </div>
    </div>
  );
}

function ShieldCheckIcon() {
  return (
    <svg className="h-5 w-5 text-primary mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  );
}
