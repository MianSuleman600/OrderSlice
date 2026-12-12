'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Mail, LockKeyhole, Eye, EyeOff, AlertCircle, LogIn, UserPlus, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import toast from 'react-hot-toast';
import { registerAuthModalHandler, unregisterAuthModalHandler, setAuthModalOpen } from '@/lib/authModalService';
import SocialLoginButtons from '@/src/components/SocialLoginButtons';
import { PASSWORD_HINT, validatePassword } from '@/src/lib/passwordPolicy';
import { cn } from '@/lib/utils';

type AuthView = 'login' | 'register' | 'forgot-password' | 'verify-otp';

type AuthModalContentProps = {
  view: AuthView;
  onViewChange: (v: AuthView, email?: string) => void;
  onDismiss: () => void;
  onSuccess: () => void;
};

type AuthModalContextType = {
  showAuthModal: (view?: AuthView) => Promise<void>;
};

const AuthModalContext = createContext<AuthModalContextType | null>(null);

export function useAuthModal() {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error('useAuthModal must be used within AuthModalProvider');
  return ctx;
}

type AuthPromise = { resolve: () => void; reject: (reason?: unknown) => void };

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<AuthView>('login');
  const promiseRef = useRef<AuthPromise | null>(null);

  const showAuthModal = useCallback(async (initialView?: AuthView) => {
    return new Promise<void>((resolve, reject) => {
      setView(initialView ?? 'login');
      promiseRef.current = { resolve, reject };
      setIsOpen(true);
    });
  }, []);

  const handleViewChange = useCallback((v: AuthView, _email?: string) => {
    setView(v);
  }, []);

  useEffect(() => {
    registerAuthModalHandler(() => showAuthModal('login'));
    return () => unregisterAuthModalHandler();
  }, [showAuthModal]);

  useEffect(() => {
    setAuthModalOpen(isOpen);
  }, [isOpen]);

  const handleDismiss = useCallback(() => {
    setIsOpen(false);
    promiseRef.current?.resolve();
    promiseRef.current = null;
  }, []);

  const handleSuccess = useCallback(() => {
    setIsOpen(false);
    promiseRef.current?.resolve();
    promiseRef.current = null;
  }, []);

  return (
    <AuthModalContext.Provider value={{ showAuthModal }}>
      {children}

      <AnimatePresence>
        {isOpen && (
          <AuthModalContent
            view={view}
            onViewChange={handleViewChange}
            onDismiss={handleDismiss}
            onSuccess={handleSuccess}
          />
        )}
      </AnimatePresence>
    </AuthModalContext.Provider>
  );
}

// ─── Auth Modal UI ────────────────────────────────────────────────────────────

function AuthModalContent({
  view,
  onViewChange,
  onDismiss,
  onSuccess,
}: {
  view: AuthView;
  onViewChange: (v: AuthView, email?: string) => void;
  onDismiss: () => void;
  onSuccess: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const registeredEmailRef = useRef<string | null>(null);

  // Save and restore focus on mount/unmount
  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement;
    const timer = setTimeout(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
        'input, button, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      firstFocusable?.focus();
    }, 50);
    return () => {
      clearTimeout(timer);
      previousFocusRef.current?.focus();
    };
  }, []);

  // Escape key handler
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onDismiss();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onDismiss]);

  const handleVerifyOtp = useCallback((email: string) => {
    registeredEmailRef.current = email;
    onViewChange('verify-otp', email);
  }, [onViewChange]);

  const handleOtpSuccess = useCallback(() => {
    onSuccess();
  }, [onSuccess]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Authentication"
    >
      {/* Inert background for screen readers */}
      <div aria-hidden="true">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={onDismiss}
        />
      </div>

      <motion.div
        ref={dialogRef}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="relative w-full max-w-sm rounded-3xl border border-border/50 bg-card p-6 shadow-2xl"
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          aria-label="Close authentication dialog"
        >
          <X className="h-4 w-4" />
        </button>

        {view === 'login' && (
          <LoginForm
            onSwitchRegister={() => onViewChange('register')}
            onSwitchForgotPassword={() => onViewChange('forgot-password')}
            onSuccess={onSuccess}
          />
        )}
        {view === 'register' && (
          <RegisterForm
            onSwitchLogin={() => onViewChange('login')}
            onVerifyOtp={handleVerifyOtp}
          />
        )}
        {view === 'forgot-password' && (
          <ForgotPasswordForm
            onSwitchLogin={() => onViewChange('login')}
          />
        )}
        {view === 'verify-otp' && registeredEmailRef.current && (
          <VerifyOtpForm
            email={registeredEmailRef.current}
            onSwitchLogin={() => onViewChange('login')}
            onSuccess={handleOtpSuccess}
          />
        )}
      </motion.div>
    </div>
  );
}

// ─── Login Form ───────────────────────────────────────────────────────────────

function LoginForm({
  onSwitchRegister,
  onSwitchForgotPassword,
  onSuccess,
}: {
  onSwitchRegister: () => void;
  onSwitchForgotPassword: () => void;
  onSuccess: () => void;
}) {
  const { loginAsync } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [isLoading, setIsLoading] = useState(false);

  const validateField = (field: 'email' | 'password', value: string) => {
    setFieldErrors((prev) => ({
      ...prev,
      [field]:
        field === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
          ? 'Please enter a valid email address'
          : field === 'password' && value && value.length < 6
          ? 'Password must be at least 6 characters'
          : undefined,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { email?: string; password?: string } = {};
    if (!email.trim()) errors.email = 'Email is required';
    if (!password) errors.password = 'Password is required';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Please enter a valid email address';
    if (password && password.length < 6) errors.password = 'Password must be at least 6 characters';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    setError(null);

    try {
      await loginAsync({ email: email.trim().toLowerCase(), password });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign in');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <LogIn className="h-6 w-6 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Welcome back</h2>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to your account</p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="modal-email" className="text-xs font-semibold text-foreground/70">Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <input
            id="modal-email"
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); validateField('email', e.target.value); }}
            onBlur={(e) => validateField('email', e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? 'email-error' : undefined}
            className={`w-full rounded-xl border bg-background py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 transition-all ${fieldErrors.email ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-border/50 focus:border-primary focus:ring-primary/20'}`}
          />
        </div>
        {fieldErrors.email && (
          <p id="email-error" role="alert" className="text-xs font-medium text-destructive mt-1">{fieldErrors.email}</p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="modal-password" className="text-xs font-semibold text-foreground/70">Password</label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <input
            id="modal-password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => { setPassword(e.target.value); validateField('password', e.target.value); }}
            onBlur={(e) => validateField('password', e.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            aria-invalid={!!fieldErrors.password}
            aria-describedby={fieldErrors.password ? 'password-error' : undefined}
            className={`w-full rounded-xl border bg-background py-3 pl-10 pr-12 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 transition-all ${fieldErrors.password ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-border/50 focus:border-primary focus:ring-primary/20'}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground transition-colors"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="password-error" role="alert" className="text-xs font-medium text-destructive mt-1">{fieldErrors.password}</p>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSwitchForgotPassword}
            className="text-xs font-semibold text-primary hover:text-primary/80 transition-colors"
          >
            Forgot password?
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || !email.trim() || !password}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[14px] font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? 'Signing in...' : 'Sign In'}
      </button>
    </form>

      <SocialLoginButtons onSuccess={onSuccess} />

      <div className="flex flex-col items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onSwitchRegister}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          Don&apos;t have an account? <span className="text-primary font-semibold">Create one</span>
        </button>
      </div>
    </div>
  );
}

// ─── Register Form ────────────────────────────────────────────────────────────

function RegisterForm({
  onSwitchLogin,
  onVerifyOtp,
}: {
  onSwitchLogin: () => void;
  onVerifyOtp: (email: string) => void;
}) {
  const { registerAsync } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ fullName?: string; email?: string; password?: string }>({});
  const [isLoading, setIsLoading] = useState(false);

  const validateField = (field: 'fullName' | 'email' | 'password', value: string) => {
    setFieldErrors((prev) => ({
      ...prev,
      [field]:
        field === 'fullName' && value && value.trim().length < 2
          ? 'Name must be at least 2 characters'
          : field === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
          ? 'Please enter a valid email address'
          : field === 'password' && value
          ? (validatePassword(value) ?? undefined)
          : undefined,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { fullName?: string; email?: string; password?: string } = {};
    if (!fullName.trim()) errors.fullName = 'Full name is required';
    else if (fullName.trim().length < 2) errors.fullName = 'Name must be at least 2 characters';
    if (!email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Please enter a valid email address';
    if (!password) errors.password = 'Password is required';
    else {
      const policyError = validatePassword(password);
      if (policyError) errors.password = policyError;
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    setError(null);

    try {
      await registerAsync({ fullName: fullName.trim(), email: email.trim().toLowerCase(), password });
      onVerifyOtp(email.trim().toLowerCase());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <UserPlus className="h-6 w-6 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Create an account</h2>
        <p className="mt-1 text-sm text-muted-foreground">Join us and start ordering</p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="modal-name" className="text-xs font-semibold text-foreground/70">Full Name</label>
        <input
          id="modal-name"
          type="text"
          value={fullName}
          onChange={(e) => { setFullName(e.target.value); validateField('fullName', e.target.value); }}
          onBlur={(e) => validateField('fullName', e.target.value)}
          placeholder="John Doe"
          autoComplete="name"
          required
          aria-invalid={!!fieldErrors.fullName}
          aria-describedby={fieldErrors.fullName ? 'reg-name-error' : undefined}
          className={`w-full rounded-xl border bg-background py-3 px-4 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 transition-all ${fieldErrors.fullName ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-border/50 focus:border-primary focus:ring-primary/20'}`}
        />
        {fieldErrors.fullName && (
          <p id="reg-name-error" role="alert" className="text-xs font-medium text-destructive mt-1">{fieldErrors.fullName}</p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="modal-reg-email" className="text-xs font-semibold text-foreground/70">Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <input
            id="modal-reg-email"
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); validateField('email', e.target.value); }}
            onBlur={(e) => validateField('email', e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
            className={`w-full rounded-xl border bg-background py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 transition-all ${fieldErrors.email ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-border/50 focus:border-primary focus:ring-primary/20'}`}
          />
        </div>
        {fieldErrors.email && (
          <p id="reg-email-error" role="alert" className="text-xs font-medium text-destructive mt-1">{fieldErrors.email}</p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="modal-reg-password" className="text-xs font-semibold text-foreground/70">Password</label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <input
            id="modal-reg-password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => { setPassword(e.target.value); validateField('password', e.target.value); }}
            onBlur={(e) => validateField('password', e.target.value)}
            placeholder="Min 8 characters"
            autoComplete="new-password"
            required
            minLength={8}
            aria-invalid={!!fieldErrors.password}
            aria-describedby={fieldErrors.password ? 'reg-password-error' : undefined}
            className={`w-full rounded-xl border bg-background py-3 pl-10 pr-12 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 transition-all ${fieldErrors.password ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-border/50 focus:border-primary focus:ring-primary/20'}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground transition-colors"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="reg-password-error" role="alert" className="text-xs font-medium text-destructive mt-1">{fieldErrors.password}</p>
        )}
        {!fieldErrors.password && (
          <p className="text-[11px] leading-relaxed text-muted-foreground mt-1">{PASSWORD_HINT}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isLoading || !fullName.trim() || !email.trim() || !password}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[14px] font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? 'Creating account...' : 'Create Account'}
      </button>

      <SocialLoginButtons onSuccess={() => {}} />

      <div className="flex flex-col items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onSwitchLogin}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          Already have an account? <span className="text-primary font-semibold">Sign in</span>
        </button>
      </div>
    </form>
  );
}

// ─── Verify OTP Form ──────────────────────────────────────────────────────────

function VerifyOtpForm({
  email,
  onSwitchLogin,
  onSuccess,
}: {
  email: string;
  onSwitchLogin: () => void;
  onSuccess: () => void;
}) {
  const { verifyOtpAsync, resendVerification } = useAuth();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) return;

    setIsLoading(true);
    setError(null);

    try {
      await verifyOtpAsync({ email, otp });
      toast.success('Email verified! You are now signed in.');
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await resendVerification(email);
      toast.success('New verification code sent to your email.');
    } catch {
      // error toast is handled by the hook
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <Mail className="h-6 w-6 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Verify your email</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter the 6-digit code sent to<br />
          <span className="font-semibold text-foreground">{email}</span>
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="modal-otp" className="text-xs font-semibold text-foreground/70">Verification Code</label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <input
            id="modal-otp"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={otp}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').slice(0, 6);
              setOtp(val);
            }}
            placeholder="000000"
            autoComplete="one-time-code"
            required
            aria-invalid={!!error}
            className="w-full rounded-xl border bg-background py-3 pl-10 pr-4 text-center text-lg font-bold tracking-[0.5em] text-foreground placeholder:text-muted-foreground/20 focus:outline-none focus:ring-2 transition-all border-border/50 focus:border-primary focus:ring-primary/20"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || otp.length < 6}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[14px] font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? 'Verifying...' : 'Verify Email'}
      </button>

      <button
        type="button"
        onClick={handleResend}
        disabled={resending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-border/50 bg-background py-3 text-sm font-semibold text-foreground transition hover:bg-muted active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {resending ? 'Resending...' : 'Resend code'}
      </button>

      <div className="flex flex-col items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onSwitchLogin}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          Back to <span className="text-primary font-semibold">Sign in</span>
        </button>
      </div>
    </form>
  );
}

function ForgotPasswordForm({
  onSwitchLogin,
}: {
  onSwitchLogin: () => void;
}) {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    setError(null);

    forgotPassword({ email }, {
      onSuccess: () => setSent(true),
      onError: (err) => {
        setError(err instanceof Error ? err.message : 'Could not send reset email');
      },
      onSettled: () => setIsLoading(false),
    });
  };

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
            <Mail className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-xl font-bold text-foreground">Check your email</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            We&apos;ve sent a password reset link to <strong>{email}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onSwitchLogin}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[14px] font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <LockKeyhole className="h-6 w-6 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Reset password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter your email and we&apos;ll send you a reset link
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="modal-forgot-email" className="text-xs font-semibold text-foreground/70">Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <input
            id="modal-forgot-email"
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError(null); }}
            placeholder="you@example.com"
            autoComplete="email"
            required
            className="w-full rounded-xl border bg-background py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 border-border/50 focus:border-primary focus:ring-primary/20 transition-all"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || !email.trim()}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[14px] font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? 'Sending...' : 'Send Reset Link'}
      </button>

      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={onSwitchLogin}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="inline h-4 w-4 mr-1" />
          Back to Sign In
        </button>
      </div>
    </form>
  );
}
