import { ActivityLogSection } from '@/src/features/shop/components/ActivityLogSection';

export default function ActivityPage() {
  return (
    <div className="space-y-6 pb-20">
      <header className="space-y-2 px-1">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
          <p className="text-xs font-black uppercase tracking-wider text-primary">Shop History</p>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold sm:font-black tracking-tight text-foreground uppercase">
          Activity Log
        </h1>
        <p className="text-sm font-medium text-muted-foreground max-w-md">
          Recent orders, menu changes, and sign-in events for your shop.
        </p>
      </header>
      <ActivityLogSection />
    </div>
  );
}
