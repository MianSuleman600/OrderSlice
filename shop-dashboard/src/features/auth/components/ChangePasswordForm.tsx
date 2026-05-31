"use client";

import { zodResolver }       from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import Link                  from "next/link";
import { z }                 from "zod";
import { AuthForm, AuthField, getPasswordStrength, type PasswordStrength } from "@/src/features/auth";
import { useAuth }           from "@/src/features/auth/hooks/useAuth";

const schema = z
  .object({
    oldPassword:     z.string().min(8, "Current password must be 8+ characters"),
    newPassword:     z.string().min(8, "New password must be 8+ characters"),
    confirmPassword: z.string().min(8, "Confirm password must be 8+ characters"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords don't match",
    path:    ["confirmPassword"],
  })
  .refine((d) => d.newPassword !== d.oldPassword, {
    message: "New password must be different from current password",
    path:    ["newPassword"],
  });

const STRENGTH_COLORS: Record<string, string> = {
  "bg-red-500":    "var(--color-destructive)",
  "bg-orange-500": "var(--color-primary)",
  "bg-yellow-500": "var(--color-secondary)",
  "bg-green-500":  "var(--color-accent)",
};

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

export default function ChangePasswordForm() {
  const { changePasswordAsync, isChangingPassword } = useAuth();

  const form = useForm<z.infer<typeof schema>>({
    resolver:      zodResolver(schema),
    defaultValues: { oldPassword: "", newPassword: "", confirmPassword: "" },
  });

  const newPassword          = useWatch({ control: form.control, name: "newPassword" }) ?? "";
  const strength: PasswordStrength = getPasswordStrength(newPassword);
  const strengthColor        = STRENGTH_COLORS[strength.color] ?? "var(--color-primary)";

  const onSubmit = form.handleSubmit(async (data) => {
    await changePasswordAsync({
      oldPassword: data.oldPassword,
      newPassword: data.newPassword,
    });
    form.reset();
    // toast handled inside useAuth
  });

  const strengthBar = newPassword.length > 0 && (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
      <div
        style={{
          height: 3,
          width: "100%",
          background: "color-mix(in srgb, var(--color-foreground) 10%, transparent)",
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${(strength.strength / 4) * 100}%`,
            background: strengthColor,
            borderRadius: 99,
            boxShadow: `0 0 8px ${strengthColor}88`,
            transition: "width 0.4s ease, background 0.4s ease",
          }}
        />
      </div>
      <p
        style={{
          fontFamily: "Inter, sans-serif",
          fontSize: 10,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.2em",
          color: strengthColor,
          margin: 0,
          opacity: 0.85,
        }}
      >
        Password strength: {strength.label}
      </p>
    </div>
  );

  return (
    <AuthForm
      title="Update Security"
      subtitle="Keep your store safe by using a strong, unique password."
      onSubmit={onSubmit}
      isSubmitting={isChangingPassword}
      submitText="Save New Password"
      loadingText="Syncing..."
      footer={
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8 }}>
          <FooterLink href="/login">Back to Login</FooterLink>
        </div>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <AuthField
          label="Current Password"
          type="password"
          showPasswordToggle
          {...form.register("oldPassword")}
          error={form.formState.errors.oldPassword?.message}
        />
        <AuthField
          label="New Password"
          type="password"
          showPasswordToggle
          autoComplete="new-password"
          {...form.register("newPassword")}
          error={form.formState.errors.newPassword?.message}
          strengthBar={strengthBar}
        />
        <AuthField
          label="Confirm New Password"
          type="password"
          showPasswordToggle
          autoComplete="new-password"
          {...form.register("confirmPassword")}
          error={form.formState.errors.confirmPassword?.message}
        />
      </div>
    </AuthForm>
  );
}