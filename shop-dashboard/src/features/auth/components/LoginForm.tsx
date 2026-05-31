'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import Link from 'next/link';
import { loginSchema, type LoginFormData } from '@/src/features/auth';
import { AuthField } from './ui/AuthField';
import { AuthForm } from './ui/AuthForm';
import { useAuth } from '@/src/features/auth/hooks/useAuth';

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      style={{
        fontFamily: 'Inter, sans-serif',
        fontSize: 11,
        fontWeight: 700,
        textTransform: 'uppercase' as const,
        letterSpacing: '0.14em',
        color: 'var(--color-primary)',
        textDecoration: 'none',
        transition: 'opacity 0.2s',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.65')}
      onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
    >
      {children}
    </Link>
  );
}

function FooterMuted({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        fontFamily: 'Inter, sans-serif',
        fontSize: 11,
        fontWeight: 500,
        textTransform: 'uppercase' as const,
        letterSpacing: '0.12em',
        color: 'var(--color-muted-foreground)',
      }}
    >
      {children}
    </span>
  );
}

export default function LoginForm() {
  const { loginAsync, isLoggingIn } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await loginAsync({
        email: data.identifier,
        password: data.password,
      });
    } catch {
      // Toast handling already happens in useAuth. Swallow here so Next.js
      // does not surface the rejected promise as a runtime overlay.
    }
  });

  return (
    <AuthForm
      title="Welcome Back"
      subtitle="Sign in to your shop dashboard."
      onSubmit={onSubmit}
      isSubmitting={isLoggingIn}
      submitText="Sign In"
      loadingText="Verifying..."
      footer={
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <FooterLink href="/forgot-password">Forgot your password?</FooterLink>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FooterMuted>New shop?</FooterMuted>
            <FooterLink href="/register">Register</FooterLink>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <AuthField
          id="identifier"
          label="Email Address"
          type="email"
          placeholder="admin@yourshop.com"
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
