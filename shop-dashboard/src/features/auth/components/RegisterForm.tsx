"use client";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { registerSchema, type RegisterFormData } from "@/src/features/auth";
import { AuthField } from "./ui/AuthField";
import { AuthForm } from "./ui/AuthForm";
import { getPasswordStrength } from "../utils/validators";
import { useAuth } from "@/src/features/auth/hooks/useAuth";
import { authService, type InviteVerification } from "@/src/features/auth/services/authService";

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

const STRENGTH_COLORS: Record<string, string> = {
  "bg-red-500": "var(--color-destructive)",
  "bg-orange-500": "var(--color-primary)",
  "bg-yellow-500": "var(--color-secondary)",
  "bg-green-500": "var(--color-accent)",
};

export default function RegisterForm() {
  const searchParams = useSearchParams();
  const inviteToken = (searchParams.get("invite") ?? "").trim();
  const { registerAsync, isRegistering } = useAuth();
  const [inviteInfo, setInviteInfo] = useState<InviteVerification | null>(null);
  const [inviteState, setInviteState] = useState<"idle" | "checking" | "valid" | "invalid">(
    inviteToken ? "checking" : "invalid",
  );
  const [inviteError, setInviteError] = useState("");

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormData>({ resolver: zodResolver(registerSchema) });

  useEffect(() => {
    let cancelled = false;

    if (!inviteToken) {
      setInviteState("invalid");
      setInviteInfo(null);
      setInviteError("Invite token missing. Use the secure link sent by your onboarding admin.");
      return;
    }

    setInviteState("checking");
    setInviteError("");

    authService
      .verifyInvite(inviteToken)
      .then((data) => {
        if (cancelled) return;
        setInviteInfo(data);
        setInviteState("valid");
        setValue("identifier", data.email, { shouldValidate: true, shouldDirty: false });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setInviteInfo(null);
        setInviteState("invalid");
        setInviteError(error instanceof Error ? error.message : "Invalid invite link. Ask admin for a fresh invitation.");
      });

    return () => {
      cancelled = true;
    };
  }, [inviteToken, setValue]);

  const passwordValue = useWatch({ control, name: "password" }) ?? "";
  const strength = getPasswordStrength(passwordValue);
  const strengthColor = STRENGTH_COLORS[strength.color] ?? "var(--color-primary)";
  const strengthPercent = (strength.strength / 4) * 100;

  const formattedExpiry = useMemo(() => {
    if (!inviteInfo?.expiresAt) return null;
    const date = new Date(inviteInfo.expiresAt);
    return Number.isNaN(date.getTime()) ? null : date.toLocaleString();
  }, [inviteInfo?.expiresAt]);

  const onSubmit = handleSubmit(async (data) => {
    if (!inviteToken || inviteState !== "valid" || !inviteInfo) {
      toast.error(inviteError || "Invalid invite link. Ask admin for a fresh invitation.");
      return;
    }

    await registerAsync({
      email: data.identifier,
      password: data.password,
      inviteToken,
    });
  });

  const strengthBar = passwordValue.length > 0 && (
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
            width: `${strengthPercent}%`,
            background: strengthColor,
            borderRadius: 99,
            boxShadow: `0 0 8px ${strengthColor}99`,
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
      title="Create Account"
      subtitle="Register with your invite link to access your shop dashboard."
      onSubmit={onSubmit}
      isSubmitting={isRegistering || inviteState === "checking"}
      submitText="Create Account"
      loadingText={inviteState === "checking" ? "Checking invite..." : "Creating account..."}
      footer={
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8 }}>
          <FooterMuted>Already registered?</FooterMuted>
          <FooterLink href="/login">Sign In</FooterLink>
        </div>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {inviteState === "valid" && inviteInfo ? (
          <div
            style={{
              padding: "10px 14px",
              background: "color-mix(in srgb, var(--color-accent) 9%, white)",
              border: "1px solid color-mix(in srgb, var(--color-accent) 35%, var(--color-border))",
              borderRadius: 10,
            }}
          >
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 12, fontWeight: 600, color: "var(--color-accent)", margin: 0, lineHeight: 1.5 }}>
              Invite verified for {inviteInfo.shopName}.
            </p>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 11, fontWeight: 500, color: "var(--color-muted-foreground)", margin: "6px 0 0", lineHeight: 1.5 }}>
              Invited email: {inviteInfo.email}
            </p>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 11, fontWeight: 500, color: "var(--color-muted-foreground)", margin: "4px 0 0", lineHeight: 1.5 }}>
              Expires: {formattedExpiry ?? "Unavailable"}
            </p>
          </div>
        ) : (
          <div
            style={{
              padding: "10px 14px",
              background: inviteState === "checking"
                ? "color-mix(in srgb, var(--color-secondary) 10%, white)"
                : "color-mix(in srgb, var(--color-destructive) 8%, white)",
              border: inviteState === "checking"
                ? "1px solid color-mix(in srgb, var(--color-secondary) 35%, var(--color-border))"
                : "1px solid color-mix(in srgb, var(--color-destructive) 35%, var(--color-border))",
              borderRadius: 10,
            }}
          >
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 12, fontWeight: 500, color: inviteState === "checking" ? "var(--color-secondary)" : "var(--color-destructive)", margin: 0, lineHeight: 1.5 }}>
              {inviteState === "checking"
                ? "Checking your invite link..."
                : inviteError || "Invite token missing. Use the secure link sent by your onboarding admin."}
            </p>
          </div>
        )}

        <AuthField
          id="identifier"
          label="Email Address"
          type="email"
          placeholder="owner@yourshop.com"
          autoComplete="email"
          register={register("identifier")}
          error={errors.identifier?.message}
          disabled={inviteState !== "valid"}
        />
        <AuthField
          id="password"
          label="Password"
          type="password"
          showPasswordToggle
          placeholder="Create a strong password"
          autoComplete="new-password"
          register={register("password")}
          error={errors.password?.message}
          strengthBar={strengthBar}
          disabled={inviteState !== "valid"}
        />
        <AuthField
          id="confirmPassword"
          label="Confirm Password"
          type="password"
          showPasswordToggle
          placeholder="Repeat your password"
          autoComplete="new-password"
          register={register("confirmPassword")}
          error={errors.confirmPassword?.message}
          disabled={inviteState !== "valid"}
        />
      </div>
    </AuthForm>
  );
}
