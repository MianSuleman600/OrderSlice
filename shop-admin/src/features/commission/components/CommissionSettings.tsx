'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BanknoteArrowUp, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { useCommission, useUpdateCommission } from '@/hooks/useCommission';
import { formatCurrencyPKR } from '@/lib/formatters';

export default function CommissionSettings() {
  const [amount, setAmount] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [pendingAmount, setPendingAmount] = useState<number | null>(null);

  const { data, isLoading } = useCommission();
  const updateCommissionMutation = useUpdateCommission();

  useEffect(() => {
    if (data?.amount != null) {
      const id = setTimeout(() => setAmount(String(data.amount)), 0);
      return () => clearTimeout(id);
    }
  }, [data?.amount]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);

    if (isNaN(numAmount) || numAmount < 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    setPendingAmount(numAmount);
    setShowConfirm(true);
  };

  const handleConfirmUpdate = () => {
    if (pendingAmount != null) {
      updateCommissionMutation.mutate(pendingAmount);
    }
    setShowConfirm(false);
    setPendingAmount(null);
  };

  if (isLoading) {
    return (
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-72 animate-pulse rounded bg-muted/60 mt-2" />
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BanknoteArrowUp className="h-5 w-5" />
          Commission Settings
        </CardTitle>
        <CardDescription>
          Set the fixed PKR amount that will be added on top of each manager-set menu price for customers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="amount" className="text-sm font-medium">
              Commission Amount (PKR)
            </Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g., 10"
              className="text-lg"
              required
            />
            <p className="text-xs text-muted-foreground">
              Example: if a manager enters Rs. 1800 and commission is Rs. 10, the customer sees Rs. 1810.
            </p>
          </div>

          {data && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Current Commission</Label>
              <div className="rounded-lg border border-primary/10 bg-primary/5 p-4 shadow-[0_8px_20px_rgba(0,0,0,0.04)]">
                <div className="flex items-center gap-2">
                  <BanknoteArrowUp className="h-4 w-4 text-primary" />
                  <span className="text-2xl font-bold text-primary">{formatCurrencyPKR(data.amount)}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Active fixed commission per item
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            onClick={handleSubmit}
            disabled={updateCommissionMutation.isPending}
            className="min-w-32"
          >
            {updateCommissionMutation.isPending ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-b-2 border-white"></div>
                Updating...
              </>
            ) : (
              <>
                <BanknoteArrowUp className="mr-2 h-4 w-4" />
                Update Commission
              </>
            )}
          </Button>
        </div>

        {/* Confirmation dialog */}
        <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Update Platform Commission?</AlertDialogTitle>
              <AlertDialogDescription>
                This will change the commission from <strong>{formatCurrencyPKR(data?.amount ?? 0)}</strong> to{' '}
                <strong>{formatCurrencyPKR(pendingAmount ?? 0)}</strong> per item, affecting all shop pricing.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmUpdate}>Confirm</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
