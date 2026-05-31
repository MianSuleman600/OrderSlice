"use client";

import Link       from "next/link";
import { useRouter } from "next/navigation";
import { AuthForm }  from "./ui/AuthForm";

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      style={{
        fontFamily: "Inter, sans-serif",
        fontSize: 11,
        fontWeight: 700,
        textTransform: "uppercase",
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

// OTP flow is deprecated — Supabase handles auth directly.
// This page just redirects existing users to login.
export default function OtpForm() {
  const router = useRouter();

  return (
    <AuthForm
      title="Verification Updated"
      subtitle="OrderSlice now uses Supabase auth directly. Continue to sign in."
      onSubmit={(e) => { e.preventDefault(); router.push("/login"); }}
      isSubmitting={false}
      submitText="Go To Login"
      loadingText="Loading..."
      footer={
        <div style={{ display: "flex", justifyContent: "center" }}>
          <FooterLink href="/login">Open Login</FooterLink>
        </div>
      }
    >
      <div
        style={{
          fontFamily: "Inter, sans-serif",
          fontSize: 14,
          color: "var(--color-muted-foreground)",
          lineHeight: 1.6,
          textAlign: "center",
        }}
      >
        Email and password are now handled by Supabase sessions.
        Use the login page to continue.
      </div>
    </AuthForm>
  );
}