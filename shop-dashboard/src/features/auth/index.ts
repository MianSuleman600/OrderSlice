// src/features/auth/index.ts
// ────────────────────────────────────────────────────────────────────────────────
// Central barrel file for the entire auth feature
// All imports from this file should use: import { ... } from "@/features/auth"
// ────────────────────────────────────────────────────────────────────────────────

// Hooks

export * from "./hooks/useShop";





// Utils / Validators
export * from "./utils/validators";

// Schemas (Zod)
export * from "./schemas/authSchemas";

// Reusable UI components (shared across auth forms)
export * from "./components/ui/AuthForm";
export * from "./components/ui/AuthField";

// Individual Form Components
export * from "./components/LoginForm";
export * from "./components/RegisterForm";
export * from "./components/ChangePasswordForm";
export * from "./components/PasswordResetForm";
export * from "./components/OTPForm";

// Shared/global components used in auth (if not moved elsewhere)
export * from "../../components/Loader";  // adjust path if needed

// ────────────────────────────────────────────────────────────────────────────────
// Optional future exports (add when needed)
// ────────────────────────────────────────────────────────────────────────────────
// export * from "./constants";
// export * from "./context/AuthContext";
// ────────────────────────────────────────────────────────────────────────────────