'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { LoginFormData, loginSchema } from '@/features/auth/schemas/authSchemas';
import { useAdminLogin } from '@/hooks/useAdminAuth';
import { extractApiError } from '@/lib/api';
import { AuthField } from './ui/AuthField';
import { AuthForm } from './ui/AuthForm';
import ForgotPasswordForm from './ForgotPasswordForm';
import AdminMfaForm from './AdminMfaForm';

function FooterMuted({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        fontFamily: 'Inter, sans-serif',
        fontSize: 11,
        fontWeight: 500,
        textTransform: 'uppercase',
        letterSpacing: '0.12em',
        color: 'var(--color-muted-foreground)',
      }}
    >
      {children}
    </span>
  );
}

export default function LoginForm() {
  const loginMutation = useAdminLogin();
  const [showForgot, setShowForgot] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (data) => {
    setError('');
    try {
      await loginMutation.mutateAsync({
        email: data.identifier,
        password: data.password,
      });
      resetField('password');
    } catch (error: unknown) {
      setError(extractApiError(error));
    }
  });

  if (loginMutation.data) {
    return <AdminMfaForm mfa={loginMutation.data} onBack={() => loginMutation.reset()} />;
  }

  if (showForgot) {
    return <ForgotPasswordForm onBack={() => setShowForgot(false)} />;
  }

  return (
    <AuthForm
      title="Welcome Back"
      subtitle="Sign in to your admin dashboard."
      onSubmit={onSubmit}
      isSubmitting={loginMutation.isPending}
      submitText="Sign In"
      loadingText="Verifying..."
      footer={
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => setShowForgot(true)}
            style={{
              fontFamily: 'Inter, sans-serif',
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.10em',
              color: 'var(--color-primary)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              transition: 'opacity 0.2s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.65')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
          >
            Forgot password?
          </button>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <FooterMuted>Only admin accounts can continue here</FooterMuted>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AuthField
          id="identifier"
          label="Email Address"
          type="email"
          placeholder="admin@orderslice.com"
          autoComplete="email"
          register={register('identifier')}
          error={errors.identifier?.message}
        />
        <AuthField
          id="password"
          label="Password"
          type="password"
          showPasswordToggle
          placeholder="Enter your password"
          autoComplete="current-password"
          register={register('password')}
          error={errors.password?.message}
        />
      </div>
    </AuthForm>
  );
}
