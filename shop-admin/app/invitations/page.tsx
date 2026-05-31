import InvitationsTable from '@/features/invitations/components/InvitationsTable';

export default function InvitationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Invitations Management</h1>
        <p className="text-muted-foreground">View and manage sent invitations</p>
      </div>
      <InvitationsTable />
    </div>
  );
}