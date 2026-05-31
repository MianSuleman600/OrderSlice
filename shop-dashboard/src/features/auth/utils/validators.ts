//A:\OrderSlice\project\shop-dashboard\src\features\auth\utils\validators.ts
// ------------------------
// Password Strength Indicator
// Used for real-time UI feedback (registration, change password, etc.)
// Returns score + label + color class — NOT used for actual validation
// ------------------------
export type PasswordStrength = {
  strength: number;       // 0–4
  label: string;          // "Weak" | "Fair" | "Good" | "Strong"
  color: string;          // Tailwind bg- class for progress bar
};

export const getPasswordStrength = (password: string): PasswordStrength => {
  if (!password) {
    return { strength: 0, label: "", color: "" };
  }

  let score = 0;

  // Length bonuses
  if (password.length >= 8) score += 2;
  if (password.length >= 12) score += 2;
  if (password.length >= 16) score += 1;

  // Character variety
  if (/[a-z]/.test(password)) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z\d]/.test(password)) score += 1; // special characters

  // Determine strength level
  if (score <= 2) {
    return { strength: 1, label: "Weak", color: "bg-red-500" };
  }
  if (score <= 4) {
    return { strength: 2, label: "Fair", color: "bg-orange-500" };
  }
  if (score <= 6) {
    return { strength: 3, label: "Good", color: "bg-yellow-500" };
  }

  return { strength: 4, label: "Strong", color: "bg-green-500" };
};

