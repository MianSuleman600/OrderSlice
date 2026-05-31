"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm }     from "react-hook-form";
import Link            from "next/link";
import { z }           from "zod";
import { AuthForm, AuthField } from "@/src/features/auth";
import { useAuth }     from "@/src/features/auth/hooks/useAuth";

const schema = z.object({
  email: z.string().trim().email("Valid email is required."),
});

type FormData = z.infer<typeof schema>;

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      style={{
        fontFamily: "Inter, sans-serif",
        fontSize: 11,
        fontWeight: 700,
        textTransform: "uppercase" as const,
        letterSpacing: "0.14em",
        color: "var(--color-primary)",
        textDecoration: "none",
        transition: "opacity 0.2s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.65")}
      onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
    >
      {children}
    </Link>
  );
}

function FooterMuted({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        fontFamily: "Inter, sans-serif",
        fontSize: 11,
        fontWeight: 500,
        textTransform: "uppercase" as const,
        letterSpacing: "0.12em",
        color: "var(--color-muted-foreground)",
      }}
    >
      {children}
    </span>
  );
}

export default function PasswordResetForm() {
  const { forgotPassword, isSendingReset } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FormData>({
    resolver:      zodResolver(schema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit((data) => {
    forgotPassword(
      { email: data.email },
      { onSuccess: () => reset() } // clear field after success
    );
    // toast handled inside useAuth
  });

  return (
    <AuthForm
      title="Reset Access"
      subtitle="We'll email you a secure password reset link."
      onSubmit={onSubmit}
      isSubmitting={isSendingReset}
      submitText="Send Reset Email"
      loadingText="Sending..."
      footer={
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8 }}>
          <FooterMuted>Remembered your password?</FooterMuted>
          <FooterLink href="/login">Sign In</FooterLink>
        </div>
      }
    >
      <AuthField
        label="Email Address"
        placeholder="name@business.com"
        {...register("email")}
        error={errors.email?.message}
      />
    </AuthForm>
  );
}