
import { Suspense } from 'react';
import PasswordResetForm from "@/src/features/auth/components/PasswordResetForm";
import { SuspenseFallback } from '@/components/ui/loading';

export default function ResetPasswordPage() {
    return (
      <Suspense fallback={<SuspenseFallback minHeightClassName="min-h-[320px]" />}>
        <PasswordResetForm />
      </Suspense>
    );
}
