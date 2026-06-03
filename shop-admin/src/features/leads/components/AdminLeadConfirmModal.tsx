'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiGet } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';
import type { Lead } from '@/types/leads';

interface PlanTier {
  id: string;
  name: string;
  pricing: {
    monthly: number;
    yearly: number;
    lifetime: number;
    currency: string;
  };
}

function displayPrice(plan: PlanTier) {
  const m = plan.pricing.monthly > 0;
  const y = plan.pricing.yearly > 0;
  if (m) return { price: plan.pricing.monthly, label: '/mo' };
  if (y) return { price: plan.pricing.yearly, label: '/yr' };
  return { price: plan.pricing.lifetime, label: '' };
}

interface AdminLeadConfirmModalProps {
  lead: Lead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (data: {
    finalPlanId: string;
    finalAmount: number;
    billingInterval: string;
    negotiationNote?: string;
  }) => void;
  isPending?: boolean;
}

export default function AdminLeadConfirmModal({
  lead,
  open,
  onOpenChange,
  onConfirm,
  isPending,
}: AdminLeadConfirmModalProps) {
  // All hooks must run unconditionally and before any early return (Rules of Hooks).
  const [plans, setPlans] = useState<PlanTier[]>([]);
  const [planTier, setPlanTier] = useState<string>(lead?.planId ?? 'monthly');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    apiGet<PlanTier[]>('/plans/tiers').then(setPlans).catch(() => {});
  }, [open]);

  // Once plans load, pick the lead's chosen plan (or the first) and seed the amount.
  useEffect(() => {
    if (plans.length > 0) {
      const tier = lead?.planId && plans.some((p) => p.id === lead.planId) ? lead.planId : plans[0]!.id;
      setPlanTier(tier);
      const plan = plans.find((p) => p.id === tier);
      if (plan) setAmount(String(displayPrice(plan).price));
    }
  }, [plans, lead?.planId]);

  // Derived values (computed after hooks — no temporal-dead-zone access).
  const selectedPlan = plans.find((p) => p.id === planTier);
  const defaultPrice = selectedPlan ? displayPrice(selectedPlan).price : 0;

  if (!lead?.id) return null;

  const handlePlanChange = (value: string) => {
    setPlanTier(value);
    const plan = plans.find((p) => p.id === value);
    if (plan) setAmount(String(displayPrice(plan).price));
  };

  const handleSubmit = () => {
    onConfirm({
      finalPlanId: planTier,
      finalAmount: Number(amount) || 0,
      billingInterval: planTier === 'lifetime' ? 'lifetime' : planTier,
      negotiationNote: note || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Confirm Plan & Send Invite</DialogTitle>
          <DialogDescription>
            Review owner details, negotiate the plan, then send the invitation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-lg bg-muted/30 p-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Owner</span>
              <span className="font-medium">{lead.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shop</span>
              <span className="font-medium">{lead.shopName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{lead.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Phone</span>
              <span className="font-medium">{lead.phone}</span>
            </div>
            {lead.planId && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Selected Plan</span>
                <span className="font-medium">{plans.find((p) => p.id === lead.planId)?.name ?? lead.planId}</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-tier">Final Plan</Label>
              <Select value={planTier} onValueChange={handlePlanChange}>
                <SelectTrigger id="plan-tier">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {plans.map((plan) => {
                    const dp = displayPrice(plan);
                    return (
                      <SelectItem key={plan.id} value={plan.id}>
                        {plan.name} — {formatCurrencyPKR(dp.price)}{dp.label}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="amount">
                Negotiated Amount {defaultPrice !== Number(amount) ? '(custom)' : ''}
              </Label>
              <Input
                id="amount"
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={String(defaultPrice)}
              />
              <p className="text-xs text-muted-foreground">
                Default price: {formatCurrencyPKR(defaultPrice)}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note">Negotiation Note (optional)</Label>
              <Input
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. 10% discount agreed for first 3 months"
                maxLength={500}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending ? 'Sending...' : 'Send Invite'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
