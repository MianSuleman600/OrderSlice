'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAdminForgotPassword } from '@/hooks/useAdminAuth';
import { AuthField } from './ui/AuthField';
import { AuthForm } from './ui/AuthForm';

const schema = z.object({
  email: z.string().trim().email('Valid email is required.'),
});

type FormData = z.infer<typeof schema>;

export default function ForgotPasswordForm({ onBack }: { onBack: () => void }) {
  const forgotMutation = useAdminForgotPassword();
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await forgotMutation.mutateAsync({ email: data.email });
      setSent(true);
      reset();
    } catch {
      // toast handled in hook
    }
  });

  if (sent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm text-center">
          <div className="mb-6 flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <svg className="h-7 w-7 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
          </div>
          <h1 className="text-xl font-bold text-foreground mb-2">Check your email</h1>
          <p className="text-sm text-muted-foreground mb-6">
            If an account exists with that email, we&apos;ve sent a password reset link.
          </p>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              onBack();
            }}
            style={{
              fontFamily: 'Inter, sans-serif',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.14em',
              color: 'var(--color-primary)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <AuthForm
      title="Reset Access"
      subtitle="We'll email you a secure password reset link."
      onSubmit={onSubmit}
      isSubmitting={forgotMutation.isPending}
      submitText="Send Reset Email"
      loadingText="Sending..."
      footer={
        <button
          type="button"
          onClick={onBack}
          style={{
            fontFamily: 'Inter, sans-serif',
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.14em',
            color: 'var(--color-primary)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Back to Sign In
        </button>
      }
    >
      <AuthField
        id="email"
        label="Email Address"
        type="email"
        placeholder="admin@orderslice.com"
        autoComplete="email"
        {...register('email')}
        error={errors.email?.message}
      />
    </AuthForm>
  );
}
