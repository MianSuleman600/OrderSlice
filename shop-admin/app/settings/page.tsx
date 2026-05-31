import AdminSettings from '@/features/settings/components/AdminSettings';

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">General admin settings and configurations</p>
      </div>
      <AdminSettings />
    </div>
  );
}