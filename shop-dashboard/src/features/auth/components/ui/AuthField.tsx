"use client";

import React, { forwardRef, useCallback, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { UseFormRegisterReturn } from "react-hook-form";
import { cn } from "@/lib/utils";

interface AuthFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  register?: UseFormRegisterReturn;
  showPasswordToggle?: boolean;
  strengthBar?: React.ReactNode;
}

export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(
  (
    {
      label,
      error,
      register,
      type = "text",
      showPasswordToggle = false,
      strengthBar,
      id,
      className,
      ...props
    },
    ref,
  ) => {
    const [showPassword, setShowPassword] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    const inputType = type === "password" && showPassword ? "text" : type;
    const togglePassword = useCallback(() => setShowPassword((value) => !value), []);

    const primary = "var(--color-primary)";
    const errorColor = "var(--color-destructive)";
    const borderNormal = "var(--color-border)";
    const borderFocus = "var(--color-primary)";
    const borderError = "var(--color-destructive)";

    const currentBorder = error ? borderError : isFocused ? borderFocus : borderNormal;

    const currentBg = error
      ? "color-mix(in srgb, var(--color-destructive) 5%, white)"
      : isFocused
        ? "var(--color-muted)"
        : "color-mix(in srgb, var(--color-muted) 78%, white)";

    const currentShadow = error
      ? "0 0 0 3px color-mix(in srgb, var(--color-destructive) 12%, transparent)"
      : isFocused
        ? "0 0 0 3px color-mix(in srgb, var(--color-primary) 14%, transparent)"
        : "none";

    return (
      <>
        <style>{`
          @keyframes auth-error-slide {
            from { opacity: 0; transform: translateY(-4px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .auth-eye-btn {
            position: absolute;
            right: 4px;
            top: 50%;
            transform: translateY(-50%);
            width: 40px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: none;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            transition: color 0.2s, background 0.2s;
            color: var(--color-muted-foreground);
          }
          .auth-eye-btn:hover {
            color: var(--color-primary);
            background: color-mix(in srgb, var(--color-primary) 10%, transparent);
          }
          .auth-input::placeholder {
            color: color-mix(in srgb, var(--color-muted-foreground) 72%, transparent);
          }
        `}</style>

        <div
          className={cn("w-full", className)}
          style={{ display: "flex", flexDirection: "column", gap: 7 }}
        >
          <label
            htmlFor={id}
            style={{
              fontFamily: "Inter, sans-serif",
              fontSize: 10,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.20em",
              paddingLeft: 2,
              color: isFocused ? primary : error ? errorColor : "var(--color-muted-foreground)",
              transition: "color 0.2s",
            }}
          >
            {label}
          </label>

          <div style={{ position: "relative" }}>
            <input
              id={id}
              type={inputType}
              ref={ref}
              className="auth-input"
              style={{
                width: "100%",
                height: 50,
                padding: `0 ${showPasswordToggle && type === "password" ? 48 : 18}px 0 18px`,
                background: currentBg,
                border: `1px solid ${currentBorder}`,
                borderRadius: 12,
                color: "var(--color-foreground)",
                fontFamily: "Inter, sans-serif",
                fontSize: 14,
                fontWeight: 400,
                outline: "none",
                transition: "border-color 0.2s, background 0.2s, box-shadow 0.2s",
                boxShadow: currentShadow,
                WebkitAppearance: "none",
              }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              {...register}
              {...props}
            />

            {showPasswordToggle && type === "password" && (
              <button
                type="button"
                onClick={togglePassword}
                className="auth-eye-btn"
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            )}

            {isFocused && !error && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: "12%",
                  right: "12%",
                  height: 2,
                  background: `linear-gradient(90deg, transparent, ${primary}, transparent)`,
                  borderRadius: "0 0 12px 12px",
                  pointerEvents: "none",
                }}
              />
            )}
          </div>

          {error && (
            <p
              role="alert"
              style={{
                fontFamily: "Inter, sans-serif",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.06em",
                color: errorColor,
                paddingLeft: 2,
                margin: 0,
                animation: "auth-error-slide 0.22s ease-out forwards",
              }}
            >
              {error}
            </p>
          )}

          {strengthBar && <div style={{ paddingTop: 4 }}>{strengthBar}</div>}
        </div>
      </>
    );
  },
);

AuthField.displayName = "AuthField";
