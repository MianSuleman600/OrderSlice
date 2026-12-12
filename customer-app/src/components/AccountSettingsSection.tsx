'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ChevronRight,
  FileText,
  Gauge,
  HelpCircle,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useDataSaver } from '@/src/providers/DataSaverContext';
import type { DataSaverMode } from '@/src/lib/dataSaver';
import {
  clearDefaultPaymentMethod,
  getDefaultPaymentMethod,
  setDefaultPaymentMethod,
  type PreferredPaymentMethod,
} from '@/src/lib/defaultPayment';
import { getWhatsAppSupportUrl } from '@/src/config/support';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { cn } from '@/lib/utils';

const DATA_SAVER_OPTIONS: { value: DataSaverMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

const PAYMENT_OPTIONS: { value: PreferredPaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash on Delivery' },
  { value: 'jazzcash', label: 'JazzCash' },
  { value: 'easypaisa', label: 'EasyPaisa' },
];

const CUSTOMER_STORAGE_KEYS = [
  'userLocation',
  'os_recent_keywords',
  'os_favorite_items',
  'os_selected_zone_id',
];

export default function AccountSettingsSection({ hasPassword = true }: { hasPassword?: boolean }) {
  const { deleteAccountAsync, isDeletingAccount } = useAuth();
  const { mode, active, browserSuggested, setMode } = useDataSaver();
  const [defaultPayment, setDefaultPayment] = useState<PreferredPaymentMethod>(
    () => getDefaultPaymentMethod() ?? 'cash',
  );
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleting = isDeletingAccount;

  const handlePaymentSelect = (method: PreferredPaymentMethod) => {
    setDefaultPayment(method);
    setDefaultPaymentMethod(method);
    toast.success('Default payment preference saved');
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteModalOpen(false);
    setConfirmText('');
    setPassword('');
    setDeleteError(null);
  };

  const handleDeleteAccount = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE' || deleting) return;
    if (hasPassword && !password) {
      setDeleteError('Enter your password to confirm deletion.');
      return;
    }

    setDeleteError(null);

    try {
      for (const key of CUSTOMER_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors.
    }

    clearDefaultPaymentMethod();

    try {
      await deleteAccountAsync({
        confirm: 'DELETE',
        ...(hasPassword ? { password } : {}),
      });
      // The hook clears the session, shows the toast and redirects home.
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : 'Could not delete account right now. Please try again.',
      );
    }
  };

  return (
    <>
      {/* App Preferences: Data Saver & Default Payment */}
      <div className="rounded-[22px] bg-card border border-border/60 p-5 shadow-soft space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[17px] font-bold text-foreground">App Preferences</h2>
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
              active
                ? 'bg-emerald-500/15 text-emerald-600'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {active ? 'Data Saver Active' : 'Standard Mode'}
          </span>
        </div>

        {/* Data Saver Mode */}
        <div className="space-y-2.5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFEBE4] text-[#FF7622]">
              <Gauge className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-foreground">Data Saver Mode</p>
              <p className="text-xs text-muted-foreground">
                Loads smaller images and disables animations for slower 2G/3G connections.
              </p>
              {mode === 'auto' && browserSuggested && (
                <p className="mt-1 text-[11px] font-semibold text-emerald-600">
                  Enabled automatically based on your connection.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/60 p-1">
            {DATA_SAVER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMode(opt.value)}
                className={cn(
                  'rounded-lg py-2 text-xs font-bold transition',
                  mode === opt.value
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-border/60 pt-4 space-y-2.5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFEBE4] text-[#FF7622]">
              <Wallet className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-foreground">Default Payment Method</p>
              <p className="text-xs text-muted-foreground">
                Pre-selected at checkout whenever supported by the shop.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {PAYMENT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handlePaymentSelect(opt.value)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-xs font-bold transition text-center',
                  defaultPayment === opt.value
                    ? 'border-[#FF7622] bg-[#FFEBE4]/60 text-[#FF7622]'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Help & Support */}
      <div className="rounded-[22px] bg-card border border-border/60 p-5 shadow-soft space-y-3">
        <h2 className="font-display text-[17px] font-bold text-foreground">Help &amp; Support</h2>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <a
            href={getWhatsAppSupportUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-xl border border-border/60 bg-background px-4 py-3 transition hover:border-emerald-500/40"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                <MessageCircle className="h-4.5 w-4.5" />
              </span>
              <span>
                <span className="block text-[13px] font-bold text-foreground">WhatsApp Support</span>
                <span className="block text-[11px] text-muted-foreground">Chat directly on WhatsApp</span>
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </a>

          <Link
            href="/support"
            className="flex items-center justify-between rounded-xl border border-border/60 bg-background px-4 py-3 transition hover:border-primary/40"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFEBE4] text-[#FF7622]">
                <HelpCircle className="h-4.5 w-4.5" />
              </span>
              <span>
                <span className="block text-[13px] font-bold text-foreground">FAQ &amp; Help Center</span>
                <span className="block text-[11px] text-muted-foreground">Common questions &amp; email</span>
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </div>
      </div>

      {/* Legal */}
      <div className="rounded-[22px] bg-card border border-border/60 p-5 shadow-soft space-y-3">
        <h2 className="font-display text-[17px] font-bold text-foreground">Legal</h2>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <Link
            href="/privacy"
            className="flex items-center justify-between rounded-xl border border-border/60 bg-background px-4 py-3 transition hover:border-primary/40"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFEBE4] text-[#FF7622]">
                <ShieldCheck className="h-4.5 w-4.5" />
              </span>
              <span>
                <span className="block text-[13px] font-bold text-foreground">Privacy Policy</span>
                <span className="block text-[11px] text-muted-foreground">How we handle your data</span>
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>

          <Link
            href="/terms"
            className="flex items-center justify-between rounded-xl border border-border/60 bg-background px-4 py-3 transition hover:border-primary/40"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFEBE4] text-[#FF7622]">
                <FileText className="h-4.5 w-4.5" />
              </span>
              <span>
                <span className="block text-[13px] font-bold text-foreground">Terms of Service</span>
                <span className="block text-[11px] text-muted-foreground">Rules for using OrderSlice</span>
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </div>
      </div>

      {/* Delete Account */}
      <div className="rounded-[22px] bg-card border border-destructive/30 p-5 shadow-soft flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-[16px] font-bold text-foreground">Delete Account</h2>
            <p className="text-xs text-muted-foreground">
              Permanently remove your personal profile, saved addresses, and active cart.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setConfirmText('');
            setPassword('');
            setDeleteError(null);
            setDeleteModalOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-bold text-destructive transition hover:bg-destructive hover:text-destructive-foreground"
        >
          <Trash2 className="h-4 w-4" />
          Delete Account
        </button>
      </div>

      {/* Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div className="w-full max-w-md rounded-[24px] bg-card border border-border p-6 shadow-lift space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="delete-account-title" className="font-display text-lg font-bold text-foreground">
                    Delete your account?
                  </h3>
                  <p className="text-xs text-muted-foreground">This action cannot be undone.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              Your profile, saved delivery addresses, favorite shops, and current cart will be permanently
              deleted. Past order records remain anonymized for restaurant accounting.
            </p>

            {hasPassword && (
              <div className="space-y-1.5">
                <label htmlFor="delete-password-input" className="block text-xs font-bold text-foreground">
                  Current password
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
                  <input
                    id="delete-password-input"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setDeleteError(null);
                    }}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    disabled={deleting}
                    className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3.5 text-sm text-foreground outline-none focus:border-destructive"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="delete-confirm-input" className="block text-xs font-bold text-foreground">
                Type <span className="text-destructive">DELETE</span> to confirm
              </label>
              <input
                id="delete-confirm-input"
                type="text"
                value={confirmText}
                onChange={(e) => {
                  setConfirmText(e.target.value);
                  setDeleteError(null);
                }}
                placeholder="DELETE"
                disabled={deleting}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-semibold text-foreground outline-none focus:border-destructive"
              />
            </div>

            {deleteError && (
              <div role="alert" className="space-y-2 rounded-xl bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                <p>{deleteError}</p>
                {/sign in with google/i.test(deleteError) && (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1 font-bold underline underline-offset-2"
                  >
                    Sign in again
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={
                  confirmText.trim().toUpperCase() !== 'DELETE' ||
                  (hasPassword && password.length === 0) ||
                  deleting
                }
                className="rounded-xl bg-destructive px-4 py-2.5 text-xs font-bold text-destructive-foreground transition disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
