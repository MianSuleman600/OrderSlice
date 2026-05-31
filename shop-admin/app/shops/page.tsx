import ShopsTable from '@/features/shops/components/ShopsTable';

export default function ShopsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Shops Management</h1>
        <p className="text-muted-foreground">Monitor and manage all shops</p>
      </div>
      <ShopsTable />
    </div>
  );
}