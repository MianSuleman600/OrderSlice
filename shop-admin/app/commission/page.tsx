import CommissionSettings from '@/features/commission/components/CommissionSettings';

export default function CommissionPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Commission Settings</h1>
        <p className="text-muted-foreground">Set the commission amount added to each order</p>
      </div>
      <CommissionSettings />
    </div>
  );
}