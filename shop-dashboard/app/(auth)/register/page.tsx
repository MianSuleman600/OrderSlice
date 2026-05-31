import { Suspense } from "react";
import RegisterForm from "@/src/features/auth/components/RegisterForm";
import { SuspenseFallback } from '@/components/ui/loading';

export default function RegisterPage() {
  return (
    <Suspense fallback={<SuspenseFallback minHeightClassName="min-h-[320px]" />}>
      <RegisterForm />
    </Suspense>
  );
}
