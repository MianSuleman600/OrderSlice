'use client';

import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { downloadReport } from '@/hooks/useAdminReports';
import { extractApiError } from '@/lib/api';
import type { FinanceHubData } from '@/types/api';

const currency = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
const money = (value: number) => `Rs ${currency.format(value / 100)}`;

export default function HybridFinanceSummary({ billing, shopId }: { billing: FinanceHubData['hybridBilling']; shopId?: string }) {
  const download = useMutation({
    mutationFn: ({ type, id }: { type: 'hybrid-billing' | 'hybrid-statement'; id?: string }) => downloadReport(type, id),
  });
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Hybrid billing · All time</h2>
        <Button size="sm" variant="outline" disabled={download.isPending}
          onClick={() => download.mutate({ type: 'hybrid-billing', id: shopId })}>Export billing CSV</Button>
      </div>
      {download.isError && <p role="alert" className="text-sm text-destructive">{extractApiError(download.error)}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-176 text-left text-sm">
          <thead><tr className="border-b text-muted-foreground">
            <th className="py-2">Shop</th><th>Charged</th><th>Collected</th><th>Refund credits</th><th>Outstanding</th><th>Available credit</th><th>Statement</th>
          </tr></thead>
          <tbody className="divide-y">
            <tr className="font-semibold">
              <th className="py-2">Total</th><td>{money(billing.totals.chargedPaisa)}</td><td>{money(billing.totals.collectedPaisa)}</td>
              <td>{money(billing.totals.refundCreditsPaisa)}</td><td>{money(billing.totals.outstandingPaisa)}</td><td>{money(billing.totals.availableCreditPaisa)}</td><td />
            </tr>
            {billing.shops.map(shop => (
              <tr key={shop.shopId}>
                <th className="py-2 font-medium">{shop.shopName}</th><td>{money(shop.chargedPaisa)}</td><td>{money(shop.collectedPaisa)}</td>
                <td>{money(shop.refundCreditsPaisa)}</td><td>{money(shop.outstandingPaisa)}</td><td>{money(shop.availableCreditPaisa)}</td>
                <td><Button size="sm" variant="ghost" disabled={download.isPending}
                  onClick={() => download.mutate({ type: 'hybrid-statement', id: shop.shopId })}>Download CSV</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
