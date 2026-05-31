import LeadsTable from '@/features/leads/components/LeadsTable';

export default function LeadsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Leads Management</h1>
        <p className="text-muted-foreground">View and manage incoming leads from the landing page</p>
      </div>
      <LeadsTable />
    </div>
  );
}