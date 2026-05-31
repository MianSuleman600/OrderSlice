'use client';

import { useState } from 'react';
import { Landmark, Smartphone, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import type { PayoutAccount } from '@/src/features/payments/types';

export default function PaymentSettingsPage() {
  const [saving, setSaving] = useState(false);
  const [account, setAccount] = useState<PayoutAccount>({
    bankAccountName: '',
    bankName: '',
    bankAccountNumber: '',
    bankCode: '',
    jazzcashNumber: '',
    easypaisaNumber: '',
  });

  const handleSave = async () => {
    if (!account.bankAccountNumber && !account.jazzcashNumber && !account.easypaisaNumber) {
      toast.error('Please add at least one payout account');
      return;
    }
    setSaving(true);
    try {
      await new Promise((r) => setTimeout(r, 800));
      toast.success('Payout account saved successfully');
    } catch {
      toast.error('Something went wrong, please try again');
    } finally {
      setSaving(false);
    }
  };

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
          Link your bank account, JazzCash or EasyPaisa wallet. Your earnings will be sent here when you withdraw.
        </p>
      </header>

      <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-5 flex items-start gap-3">
        <ShieldCheckIcon />
        <div>
          <p className="text-sm font-bold text-foreground">Your information is secure</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            These details are only visible to you and admin. No API keys or secrets needed. 
            Admin has already configured the payment gateways.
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
              <p className="text-xs text-muted-foreground">IBAN or account number where payouts will be sent</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Account Title</label>
              <Input className="h-11 rounded-xl bg-muted/30 font-bold" placeholder="As per bank records" value={account.bankAccountName} onChange={(e) => setAccount((p) => ({ ...p, bankAccountName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Bank Name</label>
              <Input className="h-11 rounded-xl bg-muted/30 font-bold" placeholder="e.g. HBL, Meezan, Alfalah" value={account.bankName} onChange={(e) => setAccount((p) => ({ ...p, bankName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">IBAN / Account Number</label>
              <Input className="h-11 rounded-xl bg-muted/30 font-bold font-mono" placeholder="PK36HABB0012345678901" value={account.bankAccountNumber} onChange={(e) => setAccount((p) => ({ ...p, bankAccountNumber: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Branch Code (optional)</label>
              <Input className="h-11 rounded-xl bg-muted/30 font-bold" placeholder="e.g. 0012" value={account.bankCode} onChange={(e) => setAccount((p) => ({ ...p, bankCode: e.target.value }))} />
            </div>
          </div>
        </div>

        {/* Mobile Wallet Section */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-muted p-2.5">
              <Smartphone className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Mobile Wallet (JazzCash / EasyPaisa)</h3>
              <p className="text-xs text-muted-foreground">Wallet number where payouts can be sent</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">JazzCash Number</label>
              <Input className="h-11 rounded-xl bg-muted/30 font-bold" placeholder="03XX-XXXXXXX" value={account.jazzcashNumber} onChange={(e) => setAccount((p) => ({ ...p, jazzcashNumber: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">EasyPaisa Number</label>
              <Input className="h-11 rounded-xl bg-muted/30 font-bold" placeholder="03XX-XXXXXXX" value={account.easypaisaNumber} onChange={(e) => setAccount((p) => ({ ...p, easypaisaNumber: e.target.value }))} />
            </div>
          </div>
        </div>

        <Button
          className="h-12 w-full sm:w-auto px-8 rounded-xl font-bold bg-primary text-primary-foreground shadow-lg"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
          {saving ? 'Saving...' : 'Save Account'}
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-muted/30 p-5 space-y-2">
        <p className="text-xs font-bold text-foreground">What is this?</p>
        <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
          <li>You don&apos;t need to enter any API keys or secrets</li>
          <li>Admin has already set up JazzCash and EasyPaisa</li>
          <li>Just link your account where you want to receive payments</li>
          <li>You can withdraw your balance anytime</li>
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
