'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAdminChangePassword } from '@/hooks/useAdminAuth';
import { AuthField } from './ui/AuthField';
import { changePasswordSchema, type ChangePasswordFormData } from '../schemas/authSchemas';

export default function ChangePasswordForm() {
  const changePasswordMutation = useAdminChangePassword();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = handleSubmit(async (data) => {
    await changePasswordMutation.mutateAsync({
      oldPassword: data.oldPassword,
      newPassword: data.newPassword,
    });
    reset();
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LockKeyhole className="h-5 w-5" />
          Account Security
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit}>
          <AuthField
            id="oldPassword"
            label="Current Password"
            type="password"
            autoComplete="current-password"
            showPasswordToggle
            register={register('oldPassword')}
            error={errors.oldPassword?.message}
            placeholder="Enter your current password"
          />
          <AuthField
            id="newPassword"
            label="New Password"
            type="password"
            autoComplete="new-password"
            showPasswordToggle
            register={register('newPassword')}
            error={errors.newPassword?.message}
            placeholder="Enter a new password"
          />
          <AuthField
            id="confirmNewPassword"
            label="Confirm New Password"
            type="password"
            autoComplete="new-password"
            showPasswordToggle
            register={register('confirmNewPassword')}
            error={errors.confirmNewPassword?.message}
            placeholder="Confirm your new password"
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
