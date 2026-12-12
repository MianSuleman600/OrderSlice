// src/lib/passwordPolicy.ts
//
// Single source of truth for password strength in the customer app.
// Must stay in sync with the backend `strongPassword` zod rule
// (backend-dashboad/src/core/auth/auth.schema.ts) and the Supabase
// Dashboard Auth → Password settings.

export const PASSWORD_MAX_LENGTH = 72;
/** Supabase hashes at most 72 bytes and rejects anything longer. */
export const PASSWORD_MAX_BYTES = 72;

export function passwordByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export type PasswordRule = {
  id: string;
  label: string;
  test: (value: string) => boolean;
};

export const PASSWORD_RULES: readonly PasswordRule[] = [
  { id: 'length',  label: 'At least 8 characters',  test: (v) => v.length >= 8 },
  { id: 'upper',   label: 'One uppercase letter',   test: (v) => /[A-Z]/.test(v) },
  { id: 'lower',   label: 'One lowercase letter',   test: (v) => /[a-z]/.test(v) },
  { id: 'digit',   label: 'One number',             test: (v) => /\d/.test(v) },
  { id: 'special', label: 'One special character',  test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export const PASSWORD_HINT =
  'Use 8 or more characters with an uppercase letter, a lowercase letter, a number and a special character.';

/** Returns an error message, or null when the password satisfies every rule. */
export function validatePassword(password: string): string | null {
  if (!password) return 'Enter a password';
  if (password.length > PASSWORD_MAX_LENGTH || passwordByteLength(password) > PASSWORD_MAX_BYTES) {
    return `Password cannot exceed ${PASSWORD_MAX_LENGTH} characters`;
  }

  const failed = PASSWORD_RULES.find((rule) => !rule.test(password));
  if (!failed) return null;
  if (failed.id === 'length') return 'Password must be at least 8 characters';
  return `Password must include ${failed.label.toLowerCase()}`;
}

export function isStrongPassword(password: string): boolean {
  return validatePassword(password) === null;
}
