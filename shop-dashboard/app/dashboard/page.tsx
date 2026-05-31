import { Suspense } from 'react';
import DashboardContent from '@/src/features/home/components/DashboardContent';
import { SuspenseFallback } from '@/components/ui/loading';

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <SuspenseFallback
          minHeightClassName="h-96"
          className="rounded-xl border border-border bg-card/40"
        />
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
