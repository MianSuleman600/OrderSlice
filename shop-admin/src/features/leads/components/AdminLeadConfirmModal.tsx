'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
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

const BILLING_INTERVALS = ['monthly', 'yearly', 'lifetime'] as const;
type BillingInterval = typeof BILLING_INTERVALS[number];

function getIntervals(plan: PlanTier) {
  const offered = BILLING_INTERVALS.filter(interval => plan.pricing[interval] > 0);
  return offered.length ? offered : BILLING_INTERVALS;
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
  const catalog = useQuery({
    queryKey: ['invite-plan-tiers'],
    queryFn: () => apiGet<PlanTier[]>('/plans/tiers'),
    enabled: open,
  });
  const [planTier, setPlanTier] = useState('');
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open || !catalog.data?.length) return;
    const plan = catalog.data.find(p => p.id === (lead.finalPlanId ?? lead.planId)) ?? catalog.data[0]!;
    const available = getIntervals(plan);
    const savedInterval = available.find(option => option === lead.billingInterval);
    const selectedInterval = savedInterval ?? available[0]!;
    setPlanTier(plan.id);
    setInterval(selectedInterval);
    setAmount(String(lead.finalPlanId === plan.id && lead.finalAmount != null
      ? lead.finalAmount : plan.pricing[selectedInterval]));
    setNote(lead.negotiationNote ?? '');
  }, [open, catalog.data, lead]);

  const plans = catalog.data ?? [];
  const selectedPlan = plans.find(plan => plan.id === planTier);
  const defaultPrice = selectedPlan?.pricing[interval] ?? 0;
  const validAmount = amount.trim() !== '' && Number.isFinite(Number(amount)) && Number(amount) >= 0;

  function handlePlanChange(value: string) {
    const plan = plans.find(option => option.id === value);
    if (!plan) return;
    const intervals = getIntervals(plan);
    const next = intervals.includes(interval) ? interval : intervals[0]!;
    setPlanTier(value);
    setInterval(next);
    setAmount(String(plan.pricing[next]));
  }

  function handleSubmit() {
    if (!selectedPlan || !validAmount || !getIntervals(selectedPlan).includes(interval)) return;
    onConfirm({
      finalPlanId: planTier,
      finalAmount: Number(amount),
      billingInterval: interval,
      negotiationNote: note.trim() || undefined,
    });
  }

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
                  {plans.map(plan => <SelectItem key={plan.id} value={plan.id}>{plan.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {catalog.isError && <p role="alert" className="text-sm text-destructive">
              Could not load plans. <button type="button" className="underline" onClick={() => void catalog.refetch()}>Try again</button>
            </p>}
            {catalog.isFetching && !catalog.data && <p role="status" className="text-sm text-muted-foreground">Loading plans…</p>}
            {selectedPlan && <div className="space-y-1.5">
              <Label htmlFor="billing-interval">Billing interval</Label>
              <Select value={interval} onValueChange={(value: BillingInterval) => {
                setInterval(value);
                setAmount(String(selectedPlan.pricing[value]));
              }}>
                <SelectTrigger id="billing-interval"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {getIntervals(selectedPlan).map(value => (
                    <SelectItem key={value} value={value} className="capitalize">{value}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>}

            <div className="space-y-1.5">
              <Label htmlFor="amount">
                Negotiated Amount {defaultPrice !== Number(amount) ? '(custom)' : ''}
              </Label>
              <Input
                id="amount"
                type="number"
                readOnly={selectedPlan?.id === 'hybrid'}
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
          <Button onClick={handleSubmit} disabled={isPending || !selectedPlan || !validAmount}>
            {isPending ? 'Sending...' : 'Send Invite'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
