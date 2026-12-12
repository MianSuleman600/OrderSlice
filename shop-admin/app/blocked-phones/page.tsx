import BlockedPhones from '@/features/phones/components/BlockedPhones';

export default function BlockedPhonesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Blocked Phone Numbers</h1>
        <p className="text-muted-foreground">
          Stop abusive customers from starting guest checkout or placing new orders.
        </p>
      </div>
      <BlockedPhones />
    </div>
  );
}
