import type { Metadata } from 'next';
import OverviewCards from '@/features/overview/components/OverviewCards';
import IncomeChart from '@/features/overview/components/IncomeChart';
import OperationalHealthPanel from '@/features/overview/components/OperationalHealthPanel';

export const metadata: Metadata = {
  title: 'Admin Overview',
  description: 'Monitor revenue, shop health, and operational risk across all shops.',
};

export default function OverviewPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Admin Overview</h1>
        <p className="text-muted-foreground">Monitor revenue, shop health, and operational risk</p>
      </div>
      <OverviewCards />
      <OperationalHealthPanel />
      <IncomeChart />
    </div>
  );
}
