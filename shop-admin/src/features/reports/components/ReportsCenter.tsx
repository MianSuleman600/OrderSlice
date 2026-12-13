'use client';

import { useState } from 'react';
import { ArrowDownToLine, ChartColumnIncreasing, Clock3, ShieldAlert, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import MetricCard from '@/components/admin/MetricCard';
import PageHeader from '@/components/admin/PageHeader';
import ShopFilter from '@/components/admin/ShopFilter';
import { LoadingInline } from '@/components/ui/loading';
import { extractApiError } from '@/lib/api';
import { useAdminReports, downloadReport, type AdminReportStatus } from '@/hooks/useAdminReports';
import { useReconciliation } from '@/hooks/useReconciliation';
import toast from 'react-hot-toast';

function formatPKR(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

const STATUS_STYLES: Record<AdminReportStatus, string> = {
  ready: 'bg-accent/10 text-accent border-accent/20',
  processing: 'bg-primary/10 text-primary border-primary/20',
  failed: 'bg-destructive/10 text-destructive border-destructive/20',
};

export default function ReportsCenter() {
  const [selectedShop, setSelectedShop] = useState('all');
  const shopFilter = selectedShop !== 'all' ? selectedShop : undefined;
  const { data: reports = [], isLoading, isError } = useAdminReports(shopFilter);
  const { data: recon, isLoading: reconLoading } = useReconciliation(shopFilter);

  const readyReports = reports.filter((report) => report.status === 'ready').length;
  const processingReports = reports.filter((report) => report.status === 'processing').length;
  const failedReports = reports.filter((report) => report.status === 'failed').length;

  const handleDownload = async (downloadType: Parameters<typeof downloadReport>[0]) => {
    try {
      await downloadReport(downloadType, selectedShop !== 'all' ? selectedShop : undefined);
      toast.success('Report downloaded');
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Insight Engine"
        title="Reports Center"
        description="Give admins operational, growth, and finance visibility with downloadable reporting across the whole platform."
      />

      <div className="flex items-center gap-4">
        <ShopFilter value={selectedShop} onChange={setSelectedShop} />
      </div>

      {/* Revenue Reconciliation Summary */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Revenue Reconciliation</h2>
            {recon?.generatedAt && (
              <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                As of {new Date(recon.generatedAt).toLocaleString()}
              </p>
            )}
          </div>
          <Scale className="h-4 w-4 text-muted-foreground/40" />
        </div>
        <div className="p-5">
          {reconLoading ? (
            <div className="flex items-center justify-center py-6">
              <LoadingInline label="Loading reconciliation..." />
            </div>
          ) : recon ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Delivered Orders</p>
                <p className="text-2xl font-black text-foreground">{recon.deliveredOrderCount.toLocaleString()}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Gross Revenue (GMV)</p>
                <p className="text-xl font-black text-foreground">{formatPKR(recon.gmv)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Legacy Commission</p>
                <p className="text-xl font-black text-emerald-600">{formatPKR(recon.platformRevenue)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Net Shop Revenue</p>
                <p className="text-xl font-black text-foreground">{formatPKR(recon.netShopRevenue)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Paid Out</p>
                <p className="text-xl font-black text-blue-600">{formatPKR(recon.paidOut)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  Pending Payouts <span className="normal-case font-medium">({recon.pendingCount})</span>
                </p>
                <p className="text-xl font-black text-amber-600">{formatPKR(recon.pendingAmount)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Hybrid order fees after refund credits</p>
                <p className="text-xl font-semibold">{formatPKR((recon.hybridOrderChargesPaisa - recon.hybridOrderCreditsPaisa) / 100)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Hybrid payments collected</p>
                <p className="text-xl font-semibold">{formatPKR(recon.hybridCollectedPaisa / 100)}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-4">No reconciliation data available.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Generated" value={reports.length.toString()} helper="Reports available in the registry" icon={ChartColumnIncreasing} />
        <MetricCard label="Ready" value={readyReports.toString()} helper="Available for download" icon={ArrowDownToLine} />
        <MetricCard label="Processing" value={processingReports.toString()} helper="Still being prepared" icon={Clock3} />
        <MetricCard label="Failed" value={failedReports.toString()} helper="Requires inspection or rerun" icon={ShieldAlert} />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Report Registry</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                <th className="px-5 py-4">Report</th>
                <th className="px-5 py-4">Scope</th>
                <th className="px-5 py-4">Type</th>
                <th className="px-5 py-4">Generated At</th>
                <th className="px-5 py-4">Rows</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center">
                    <LoadingInline label="Loading reports..." />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-destructive">
                    Unable to load reports
                  </td>
                </tr>
              ) : reports.map((report) => (
                <tr key={report.id} className="hover:bg-muted/20">
                  <td className="px-5 py-4">
                    <p className="text-sm font-bold text-foreground">{report.title}</p>
                    <p className="text-xs text-muted-foreground">{report.id}</p>
                  </td>
                  <td className="px-5 py-4 text-sm text-foreground">{report.scope}</td>
                  <td className="px-5 py-4 text-sm text-foreground">{report.type}</td>
                  <td className="px-5 py-4 text-sm text-muted-foreground">{new Date(report.generatedAt).toLocaleString()}</td>
                  <td className="px-5 py-4 text-sm font-medium text-foreground">{report.rows.toLocaleString()}</td>
                  <td className="px-5 py-4">
                    <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${STATUS_STYLES[report.status]}`}>
                      {report.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Button variant="outline" size="sm" disabled={report.status !== 'ready'} onClick={() => handleDownload(report.downloadType)}>
                      <ArrowDownToLine className="mr-2 h-4 w-4" />
                      Download
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
