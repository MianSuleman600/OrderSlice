//A:\OrderSlice\project\shop-dashboard\app\(auth)\verify\page.tsx
import { Suspense } from 'react';
import OtpForm from "@/src/features/auth/components/OTPForm";
import { SuspenseFallback } from '@/components/ui/loading';

export default function VerifyPage() {
    return (
      <Suspense fallback={<SuspenseFallback minHeightClassName="min-h-[320px]" />}>
        <OtpForm />
      </Suspense>
    );
}
