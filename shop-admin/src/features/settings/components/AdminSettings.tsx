'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ChangePasswordForm } from '@/features/auth';
import { useAdminLogout } from '@/hooks/useAdminAuth';

export default function AdminSettings() {
  const logoutMutation = useAdminLogout();

  return (
    <div className="space-y-6">
      <ChangePasswordForm />

      <Card>
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="notifications">Email Notifications</Label>
              <p className="text-sm text-muted-foreground">Receive notifications for new leads and shop activities</p>
            </div>
            <Switch id="notifications" defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="auto-approve">Auto-approve Shops</Label>
              <p className="text-sm text-muted-foreground">Automatically activate new shops after invite acceptance</p>
            </div>
            <Switch id="auto-approve" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session Controls</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <h4 className="font-medium">Log out from this device</h4>
              <p className="text-sm text-muted-foreground">Ends the current admin session on this browser.</p>
              <Button variant="outline" className="mt-2" disabled={logoutMutation.isPending} onClick={() => logoutMutation.mutate('local')}>
                {logoutMutation.isPending ? 'Logging out...' : 'Log out'}
              </Button>
            </div>
            <div>
              <h4 className="font-medium">Log out from all devices</h4>
              <p className="text-sm text-muted-foreground">Revokes your admin sessions everywhere and requires a fresh sign-in.</p>
              <Button variant="destructive" className="mt-2" disabled={logoutMutation.isPending} onClick={() => logoutMutation.mutate('global')}>
                {logoutMutation.isPending ? 'Processing...' : 'Log out everywhere'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
