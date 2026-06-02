'use client';

import { useState } from 'react';
import { ArrowDownToLine, ChartColumnIncreasing, Clock3, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import MetricCard from '@/components/admin/MetricCard';
import PageHeader from '@/components/admin/PageHeader';
import ShopFilter from '@/components/admin/ShopFilter';
import { LoadingInline } from '@/components/ui/loading';
import { extractApiError } from '@/lib/api';
import { useAdminReports, downloadReport, type AdminReportStatus } from '@/hooks/useAdminReports';
import toast from 'react-hot-toast';

const STATUS_STYLES: Record<AdminReportStatus, string> = {
  ready: 'bg-accent/10 text-accent border-accent/20',
  processing: 'bg-primary/10 text-primary border-primary/20',
  failed: 'bg-destructive/10 text-destructive border-destructive/20',
};

export default function ReportsCenter() {
  const [selectedShop, setSelectedShop] = useState('all');
  const { data: reports = [], isLoading, isError } = useAdminReports(selectedShop !== 'all' ? selectedShop : undefined);

  const readyReports = reports.filter((report) => report.status === 'ready').length;
  const processingReports = reports.filter((report) => report.status === 'processing').length;
  const failedReports = reports.filter((report) => report.status === 'failed').length;

  const handleDownload = async (downloadType: 'shops' | 'leads' | 'orders' | 'finance' | 'subscriptions') => {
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
