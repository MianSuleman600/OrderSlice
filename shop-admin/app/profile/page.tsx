import AdminProfile from '@/features/profile/components/AdminProfile';

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Admin Profile</h1>
        <p className="text-muted-foreground">Manage your admin account details</p>
      </div>
      <AdminProfile />
    </div>
  );
}