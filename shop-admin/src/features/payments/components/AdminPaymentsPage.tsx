'use client';

import { useAdminSession } from '@/hooks/useAdminAuth';
import { useState, useEffect, useCallback } from 'react';
import {
  RotateCcw, Check, X, Clock3, Loader2, TriangleAlert, AlertCircle,
  CheckCircle2, XCircle, ChevronDown, ChevronUp, ChevronLeft, ChevronRight,
  Search, Settings2, Landmark, Smartphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog';
import PageHeader from '@/components/admin/PageHeader';
import { adminApi, apiGet, apiPost, apiPut, extractApiError } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';
import toast from 'react-hot-toast';

// ── Types ─────────────────────────────────────────────────────────────────────

type PaymentTransaction = {
  id: string; shopId: string; orderId?: string | null;
  provider: string; amount: number; currency: string;
  status: string; transactionId?: string | null; createdAt: string;
  shop?: { profile?: { shopName?: string } };
};

type PayoutRecord = {
  id: string; shopId: string; shopName?: string;
  amount: number; bankAccountName: string; bankName: string;
  bankAccountNumber?: string; status: string; createdAt: string;
  processorRef?: string | null; notes?: string | null;
  shopAvailableBalance?: number; isOverBalance?: boolean;
};

type PlatformSettings = {
  jazzcashMerchantId: string;
  hasJazzcashSecretKey: boolean;
  jazzcashApiUrl: string;
  easypaisaMerchantId: string;
  hasEasypaisaSecretKey: boolean;
  easypaisaApiUrl: string;
  globalCommissionPct: number;
  payoutThreshold: number;
  payoutSchedule: string;
  isLive: boolean;
};

type Meta = { total: number; limit: number; offset: number };
type Tab = 'payouts' | 'transactions' | 'settings';

// ── Style helpers ─────────────────────────────────────────────────────────────

const TX_STYLES: Record<string, string> = {
  succeeded: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  pending:   'bg-amber-500/10 text-amber-700 border-amber-500/20',
  processing:'bg-blue-500/10 text-blue-700 border-blue-500/20',
  failed:    'bg-destructive/10 text-destructive border-destructive/20',
  refunded:  'bg-purple-500/10 text-purple-700 border-purple-500/20',
};
const TX_LABELS: Record<string, string> = {
  succeeded:'Succeeded', pending:'Pending', processing:'Processing',
  failed:'Failed', refunded:'Refunded', partially_refunded:'Part. Refunded',
};
const PO_STYLES: Record<string, string> = {
  completed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  pending:   'bg-amber-500/10 text-amber-700 border-amber-500/20',
  processing:'bg-blue-500/10 text-blue-700 border-blue-500/20',
  failed:    'bg-destructive/10 text-destructive border-destructive/20',
  cancelled: 'bg-muted text-muted-foreground border-border',
};
const PO_LABELS: Record<string, string> = {
  completed:'Transferred', pending:'Pending Review', processing:'Processing',
  failed:'Failed', cancelled:'Rejected',
};

function StatusBadge({ status, styles, labels }: { status: string; styles: Record<string, string>; labels: Record<string, string> }) {
  return (
    <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-tight ${styles[status] ?? 'bg-muted text-muted-foreground border-border'}`}>
      {labels[status] ?? status}
    </span>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <TriangleAlert className="h-8 w-8 text-destructive" />
      <p className="text-sm font-medium text-destructive">Failed to load data</p>
      <Button variant="outline" size="sm" onClick={onRetry}><RotateCcw className="h-3.5 w-3.5 mr-1" /> Retry</Button>
    </div>
  );
}

function Pagination({ meta, onPage }: { meta: Meta; onPage: (offset: number) => void }) {
  const page = Math.floor(meta.offset / meta.limit) + 1;
  const total = Math.ceil(meta.total / meta.limit);
  if (total <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-4 border-t border-border">
      <p className="text-xs text-muted-foreground">
        Showing {meta.offset + 1}–{Math.min(meta.offset + meta.limit, meta.total)} of {meta.total}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={page <= 1}
          onClick={() => onPage(meta.offset - meta.limit)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-xs font-bold text-foreground">{page} / {total}</span>
        <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={page >= total}
          onClick={() => onPage(meta.offset + meta.limit)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ── Approve Dialog ────────────────────────────────────────────────────────────

function ApproveDialog({ payout, onClose, onDone }: { payout: PayoutRecord; onClose: () => void; onDone: () => void }) {
  const [processorRef, setProcessorRef] = useState('');
  const [override, setOverride] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const approvedAmount = override ? parseFloat(override) : payout.amount;
  const isOverride = override !== '' && parseFloat(override) !== payout.amount;
  const isWallet = payout.bankName === 'JazzCash' || payout.bankName === 'EasyPaisa';

  const handleApprove = async () => {
    if (!processorRef.trim()) { toast.error('Transfer reference is required'); return; }
    if (isOverride && (approvedAmount <= 0 || approvedAmount > payout.amount)) {
      toast.error(`Override must be between Rs 1 and Rs ${payout.amount}`); return;
    }
    setLoading(true);
    try {
      await apiPost(`/payments/payouts/${payout.id}/approve`, {
        processorRef: processorRef.trim(),
        ...(isOverride ? { approvedAmount } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success(`Payout approved — ${formatCurrencyPKR(approvedAmount)} marked as transferred`);
      onDone(); onClose();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Approve Payout
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4 text-sm text-muted-foreground">
              {/* Shop info */}
              <div className="rounded-lg bg-muted p-3 space-y-1 text-foreground text-xs">
                <p className="font-bold">{payout.shopName ?? payout.shopId.slice(0, 8)}</p>
                <div className="flex items-center gap-1.5">
                  {isWallet ? <Smartphone className="h-3 w-3 text-muted-foreground" /> : <Landmark className="h-3 w-3 text-muted-foreground" />}
                  <p>{payout.bankAccountName} · {payout.bankName}</p>
                </div>
                <p className="font-mono">{payout.bankAccountNumber ?? '—'}</p>
                <p>Requested: <span className="font-bold">{formatCurrencyPKR(payout.amount)}</span></p>
                {payout.shopAvailableBalance !== undefined && (
                  <p>Balance: <span className={`font-bold ${payout.isOverBalance ? 'text-red-600' : 'text-emerald-600'}`}>
                    {formatCurrencyPKR(payout.shopAvailableBalance)}
                  </span>{payout.isOverBalance && <span className="ml-1 text-red-600">⚠ Over balance</span>}</p>
                )}
              </div>

              {/* Transfer reference */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  {isWallet ? `${payout.bankName} Transfer Reference *` : 'Bank Transfer Reference *'}
                </label>
                <Input placeholder={isWallet ? 'e.g. JC-TXN-20260613-001' : 'e.g. HBL-IBFT-20260613-001'}
                  className="h-10 rounded-lg font-mono text-sm"
                  value={processorRef} onChange={(e) => setProcessorRef(e.target.value)} autoFocus />
                <p className="text-[10px] text-muted-foreground">
                  {isWallet ? `Enter the ${payout.bankName} transaction ID after you send` : 'Enter the IBFT/TT reference from your bank portal'}
                </p>
              </div>

              {/* Amount override */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Override Amount (optional)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">Rs</span>
                  <Input type="number" min="1" max={payout.amount} step="100"
                    placeholder={String(payout.amount)} className="h-10 rounded-lg pl-9 font-bold"
                    value={override} onChange={(e) => setOverride(e.target.value)} />
                </div>
                {isOverride && (
                  <p className="text-[10px] text-amber-700 bg-amber-500/10 rounded px-2 py-1">
                    Paying Rs {approvedAmount} instead of Rs {payout.amount} — Rs {(payout.amount - approvedAmount).toFixed(0)} stays in balance
                  </p>
                )}
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Note (optional)</label>
                <Input placeholder="Reason for adjustment, etc." className="h-10 rounded-lg text-sm"
                  value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleApprove} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Check className="h-4 w-4 mr-1" />}
            Approve & Mark Transferred
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ── Reject Dialog ─────────────────────────────────────────────────────────────

function RejectDialog({ payout, onClose, onDone }: { payout: PayoutRecord; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleReject = async () => {
    if (!reason.trim()) { toast.error('Please provide a reason'); return; }
    setLoading(true);
    try {
      await apiPost(`/payments/payouts/${payout.id}/reject`, { reason: reason.trim() });
      toast.success('Payout rejected');
      onDone(); onClose();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <XCircle className="h-5 w-5 text-destructive" /> Reject Payout
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>Rejecting <strong className="text-foreground">{formatCurrencyPKR(payout.amount)}</strong> from{' '}
                <strong className="text-foreground">{payout.shopName ?? payout.bankAccountName}</strong>.</p>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Reason *</label>
                <Input placeholder="e.g. Incorrect bank account number" className="h-10 rounded-lg text-sm"
                  value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleReject} disabled={loading} className="bg-destructive hover:bg-destructive/90">
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <X className="h-4 w-4 mr-1" />}
            Reject Payout
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ── Platform Settings Form ────────────────────────────────────────────────────

function PlatformSettingsTab() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  // Form fields — secrets are write-only (never read back)
  const [jcMerchant, setJcMerchant] = useState('');
  const [jcSecret, setJcSecret] = useState('');
  const [jcUrl, setJcUrl] = useState('');
  const [epMerchant, setEpMerchant] = useState('');
  const [epSecret, setEpSecret] = useState('');
  const [epUrl, setEpUrl] = useState('');
  const [commission, setCommission] = useState('');
  const [threshold, setThreshold] = useState('');
  const [isLive, setIsLive] = useState(false);

  const load = useCallback(() => {
    setLoading(true); setError(false);
    apiGet<PlatformSettings>('/payments/platform-settings')
      .then((data) => {
        setSettings(data);
        if (data) {
          setJcMerchant(data.jazzcashMerchantId ?? '');
          setJcUrl(data.jazzcashApiUrl ?? '');
          setEpMerchant(data.easypaisaMerchantId ?? '');
          setEpUrl(data.easypaisaApiUrl ?? '');
          setCommission(String(data.globalCommissionPct ?? 2.2));
          setThreshold(String(data.payoutThreshold ?? 1000));
          setIsLive(data.isLive ?? false);
        }
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    const pct = parseFloat(commission);
    if (Number.isNaN(pct) || pct < 0 || pct > 50) {
      toast.error('Commission must be between 0% and 50%'); return;
    }
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        globalCommissionPct: pct,
        payoutThreshold: parseFloat(threshold) || 1000,
        isLive,
      };
      if (jcMerchant) body.jazzcashMerchantId = jcMerchant;
      if (jcSecret)   body.jazzcashSecretKey   = jcSecret;
      if (jcUrl)      body.jazzcashApiUrl       = jcUrl;
      if (epMerchant) body.easypaisaMerchantId  = epMerchant;
      if (epSecret)   body.easypaisaSecretKey    = epSecret;
      if (epUrl)      body.easypaisaApiUrl       = epUrl;

      await apiPut('/payments/platform-settings', body);
      toast.success('Platform settings saved');
      setJcSecret(''); setEpSecret(''); // clear write-only fields
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (error) return <ErrorState onRetry={load} />;

  const SecretHint = ({ has, name }: { has: boolean; name: string }) => (
    <p className="text-[10px] text-muted-foreground mt-1 ml-1">
      {has ? <span className="text-emerald-600">✓ {name} is configured — enter a new value to replace</span>
           : <span className="text-amber-600">⚠ {name} not set</span>}
    </p>
  );

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Live/Test toggle */}
      <div className={`rounded-2xl border p-5 flex items-center justify-between ${isLive ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-amber-500/30 bg-amber-500/5'}`}>
        <div>
          <p className="text-sm font-bold text-foreground">{isLive ? 'Live Mode' : 'Test Mode'}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isLive ? 'Real transactions are being processed.' : 'Sandbox — no real money is moved.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsLive((v) => !v)}
          className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${isLive ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${isLive ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>

      {/* Commission & Payout */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <h3 className="text-sm font-bold text-foreground">Commission & Payout Rules</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Platform Commission %</label>
            <div className="relative">
              <Input type="number" min="0" max="50" step="0.1" className="h-10 rounded-lg pr-8 font-bold"
                value={commission} onChange={(e) => setCommission(e.target.value)} />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">%</span>
            </div>
            <p className="text-[10px] text-muted-foreground ml-1">Deducted from shop balance on each order</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Min Payout Threshold</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">Rs</span>
              <Input type="number" min="0" step="100" className="h-10 rounded-lg pl-9 font-bold"
                value={threshold} onChange={(e) => setThreshold(e.target.value)} />
            </div>
            <p className="text-[10px] text-muted-foreground ml-1">Shops must have at least this balance to withdraw</p>
          </div>
        </div>
      </div>

      {/* JazzCash */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-[#E91E8C]/10 p-2"><Smartphone className="h-4 w-4 text-[#E91E8C]" /></div>
          <div>
            <h3 className="text-sm font-bold text-foreground">JazzCash</h3>
            <p className="text-xs text-muted-foreground">Platform-level credentials (used if shop has no own config)</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Merchant ID</label>
            <Input className="h-10 rounded-lg font-mono text-sm" placeholder="MC12345"
              value={jcMerchant} onChange={(e) => setJcMerchant(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Integrity Salt / Secret *</label>
            <Input type="password" className="h-10 rounded-lg font-mono text-sm" placeholder="Enter to update"
              value={jcSecret} onChange={(e) => setJcSecret(e.target.value)} />
            <SecretHint has={settings?.hasJazzcashSecretKey ?? false} name="Secret key" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">API URL (optional)</label>
            <Input className="h-10 rounded-lg font-mono text-sm" placeholder="https://sandbox.jazzcash.com.pk/..."
              value={jcUrl} onChange={(e) => setJcUrl(e.target.value)} />
          </div>
        </div>
      </div>

      {/* EasyPaisa */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-emerald-500/10 p-2"><Smartphone className="h-4 w-4 text-emerald-600" /></div>
          <div>
            <h3 className="text-sm font-bold text-foreground">EasyPaisa</h3>
            <p className="text-xs text-muted-foreground">Platform-level credentials</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Merchant ID (storeId)</label>
            <Input className="h-10 rounded-lg font-mono text-sm" placeholder="12345"
              value={epMerchant} onChange={(e) => setEpMerchant(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Hash Key / Secret *</label>
            <Input type="password" className="h-10 rounded-lg font-mono text-sm" placeholder="Enter to update"
              value={epSecret} onChange={(e) => setEpSecret(e.target.value)} />
            <SecretHint has={settings?.hasEasypaisaSecretKey ?? false} name="Hash key" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">API URL (optional)</label>
            <Input className="h-10 rounded-lg font-mono text-sm" placeholder="https://easypay.easypaisa.com.pk/..."
              value={epUrl} onChange={(e) => setEpUrl(e.target.value)} />
          </div>
        </div>
      </div>

      <Button onClick={handleSave} disabled={saving} className="h-11 px-8 rounded-xl font-bold">
        {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />}
        {saving ? 'Saving...' : 'Save Settings'}
      </Button>
    </div>
  );
}

// ── Detail row ────────────────────────────────────────────────────────────────

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`text-xs font-medium text-foreground mt-0.5 ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

const PAGE_SIZE = 20;
const PAYOUT_FILTERS = ['pending', 'completed', 'cancelled', 'all'];

export default function AdminPaymentsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('payouts');
  const { data: admin } = useAdminSession();
  const canConfigureGateways = (admin?.adminAccess ?? 'platform') === 'platform';

  // ── Transactions state ──────────────────────────────────────────────────────
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [txLoading, setTxLoading] = useState(true);
  const [txError, setTxError] = useState(false);
  const [txMeta, setTxMeta] = useState<Meta>({ total: 0, limit: PAGE_SIZE, offset: 0 });

  // ── Payouts state ───────────────────────────────────────────────────────────
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [poLoading, setPoLoading] = useState(true);
  const [poError, setPoError] = useState(false);
  const [poMeta, setPoMeta] = useState<Meta>({ total: 0, limit: PAGE_SIZE, offset: 0 });
  const [statusFilter, setStatusFilter] = useState('pending');
  const [shopSearch, setShopSearch] = useState('');

  // ── Dialogs & expanded rows ─────────────────────────────────────────────────
  const [approveTarget, setApproveTarget] = useState<PayoutRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PayoutRecord | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleExpand = (id: string) =>
    setExpanded((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const loadTransactions = useCallback((offset = 0) => {
    setTxLoading(true); setTxError(false);
    adminApi.get(`/payments/transactions?limit=${PAGE_SIZE}&offset=${offset}`)
      .then(({ data: envelope }) => {
        setTransactions(envelope.data ?? []);
        setTxMeta(envelope.meta ?? { total: (envelope.data ?? []).length, limit: PAGE_SIZE, offset });
      })
      .catch(() => { setTxError(true); setTransactions([]); })
      .finally(() => setTxLoading(false));
  }, []);

  const loadPayouts = useCallback((status: string, offset = 0) => {
    setPoLoading(true); setPoError(false);
    const qs = [
      status !== 'all' ? `status=${status}` : '',
      `limit=${PAGE_SIZE}`,
      `offset=${offset}`,
    ].filter(Boolean).join('&');
    adminApi.get(`/payments/payouts/dashboard?${qs}`)
      .then(({ data: envelope }) => {
        const items: PayoutRecord[] = Array.isArray(envelope.data) ? envelope.data : [];
        setPayouts(items);
        setPoMeta(envelope.meta ?? { total: items.length, limit: PAGE_SIZE, offset });
      })
      .catch(() => { setPoError(true); setPayouts([]); })
      .finally(() => setPoLoading(false));
  }, []);

  useEffect(() => { loadTransactions(); }, [loadTransactions]);
  useEffect(() => { loadPayouts(statusFilter); }, [loadPayouts, statusFilter]);

  const pendingCount = payouts.filter((p) => p.status === 'pending').length;

  // Client-side shop name filter (server already paginates)
  const visiblePayouts = shopSearch.trim()
    ? payouts.filter((p) => (p.shopName ?? '').toLowerCase().includes(shopSearch.toLowerCase()))
    : payouts;

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payment Management"
        title="Platform Payments"
        description="Manage shop payout requests, monitor transactions, and configure payment gateway credentials."
      />

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-border bg-muted p-1 w-fit">
        {([
          { key: 'payouts', label: 'Payouts' },
          { key: 'transactions', label: 'Transactions' },
          { key: 'settings', label: 'Gateway Settings' },
        ] as { key: Tab; label: string }[]).filter(tab => tab.key !== 'settings' || canConfigureGateways).map(({ key, label }) => (
          <button key={key} onClick={() => setActiveTab(key)}
            className={`relative px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
              activeTab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
            {key === 'payouts' && pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                {pendingCount > 9 ? '9+' : pendingCount}
              </span>
            )}
            {key === 'settings' && <Settings2 className="inline-block h-3 w-3 ml-1.5 -mt-0.5 opacity-60" />}
          </button>
        ))}
      </div>

      {/* ─── PAYOUTS TAB ─── */}
      {activeTab === 'payouts' && (
        <div className="space-y-4">
          {/* Filter + search bar */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground shrink-0">Filter:</span>
            {PAYOUT_FILTERS.map((f) => (
              <button key={f} onClick={() => { setStatusFilter(f); loadPayouts(f); }}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-all ${
                  statusFilter === f ? 'bg-foreground text-background border-foreground'
                                    : 'bg-muted text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {f === 'pending' && pendingCount > 0 ? `Pending (${pendingCount})` : f === 'all' ? 'All' : f}
              </button>
            ))}
            <div className="relative ml-auto">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="Filter by shop name…" className="h-8 pl-8 pr-3 rounded-lg text-xs w-48"
                value={shopSearch} onChange={(e) => setShopSearch(e.target.value)} />
            </div>
            <Button variant="ghost" size="sm" className="text-[10px] font-black uppercase"
              onClick={() => loadPayouts(statusFilter, poMeta.offset)} disabled={poLoading}>
              <RotateCcw className={`h-3.5 w-3.5 mr-1 ${poLoading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>

          {poLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : poError ? (
            <ErrorState onRetry={() => loadPayouts(statusFilter)} />
          ) : (
            <div className="space-y-2">
              {visiblePayouts.length === 0 && (
                <div className="rounded-2xl border border-border bg-card p-12 text-center">
                  <p className="text-sm text-muted-foreground">
                    {shopSearch ? `No results for "${shopSearch}"` : `No payout requests ${statusFilter !== 'all' ? `with status "${statusFilter}"` : ''}`}
                  </p>
                </div>
              )}

              {visiblePayouts.map((payout) => {
                const isWallet = payout.bankName === 'JazzCash' || payout.bankName === 'EasyPaisa';
                return (
                  <div key={payout.id} className={`rounded-2xl border bg-card overflow-hidden ${payout.isOverBalance ? 'border-amber-500/40' : 'border-border'}`}>
                    <div className="flex items-center gap-3 p-4 sm:p-5 flex-wrap">
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-foreground">{payout.shopName ?? payout.bankAccountName}</p>
                          {payout.isOverBalance && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-[10px] font-black text-amber-700">
                              <AlertCircle className="h-3 w-3" /> Over Balance
                            </span>
                          )}
                          {isWallet && (
                            <Badge variant="outline" className="text-[9px] uppercase">{payout.bankName}</Badge>
                          )}
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          {isWallet ? <Smartphone className="inline h-3 w-3 mr-0.5" /> : <Landmark className="inline h-3 w-3 mr-0.5" />}
                          {payout.bankAccountNumber?.slice(-4).padStart(6, '·') ?? '—'}
                          {payout.shopAvailableBalance !== undefined && (
                            <span className="ml-2">Balance: <span className={payout.isOverBalance ? 'text-red-600 font-bold' : 'text-emerald-600 font-bold'}>
                              {formatCurrencyPKR(payout.shopAvailableBalance)}
                            </span></span>
                          )}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(payout.createdAt).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-base font-black text-foreground">{formatCurrencyPKR(payout.amount)}</p>
                        <StatusBadge status={payout.status} styles={PO_STYLES} labels={PO_LABELS} />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {payout.status === 'pending' && (
                          <>
                            <Button size="sm" className="h-8 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => setApproveTarget(payout)}>
                              <Check className="h-3.5 w-3.5 mr-1" /> Approve
                            </Button>
                            <Button size="sm" variant="outline"
                              className="h-8 rounded-lg text-xs font-bold text-destructive border-destructive/30 hover:bg-destructive/10"
                              onClick={() => setRejectTarget(payout)}>
                              <X className="h-3.5 w-3.5 mr-1" /> Reject
                            </Button>
                          </>
                        )}
                        {payout.status === 'completed' && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
                        {payout.status === 'failed' && <XCircle className="h-5 w-5 text-destructive" />}
                        {payout.status === 'processing' && <Clock3 className="h-5 w-5 text-amber-500" />}
                        {payout.status === 'cancelled' && <XCircle className="h-5 w-5 text-muted-foreground" />}
                        <button onClick={() => toggleExpand(payout.id)}
                          className="text-muted-foreground hover:text-foreground transition-colors ml-1">
                          {expanded.has(payout.id) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {expanded.has(payout.id) && (
                      <div className="border-t border-border bg-muted/30 px-5 py-3 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <Detail label="Account Name" value={payout.bankAccountName} />
                        <Detail label={isWallet ? 'Wallet' : 'Bank'} value={payout.bankName} />
                        <Detail label={isWallet ? 'Number' : 'Account No.'} value={payout.bankAccountNumber ?? '—'} mono />
                        {payout.processorRef && <Detail label="Transfer Ref" value={payout.processorRef} mono />}
                        {payout.notes && <Detail label="Notes" value={payout.notes} />}
                        <Detail label="Payout ID" value={payout.id.slice(0, 16) + '…'} mono />
                      </div>
                    )}
                  </div>
                );
              })}

              {!shopSearch && (
                <Pagination meta={poMeta} onPage={(offset) => loadPayouts(statusFilter, offset)} />
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── TRANSACTIONS TAB ─── */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" className="text-[10px] font-black uppercase"
              onClick={() => loadTransactions(txMeta.offset)} disabled={txLoading}>
              <RotateCcw className={`h-3.5 w-3.5 mr-1 ${txLoading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
          {txLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : txError ? (
            <ErrorState onRetry={() => loadTransactions()} />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-left text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      <th className="px-5 py-4">Transaction</th>
                      <th className="px-5 py-4">Shop</th>
                      <th className="px-5 py-4">Gateway</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Amount</th>
                      <th className="px-5 py-4 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {transactions.map((txn) => (
                      <tr key={txn.id} className="transition-colors hover:bg-accent/50">
                        <td className="px-5 py-4">
                          <p className="text-sm font-bold text-foreground">{txn.id.slice(0, 8)}…</p>
                          <p className="text-[10px] text-muted-foreground">{txn.transactionId?.slice(0, 18) ?? '—'}</p>
                        </td>
                        <td className="px-5 py-4 text-sm font-medium">{txn.shop?.profile?.shopName ?? txn.shopId.slice(0, 8)}</td>
                        <td className="px-5 py-4"><Badge variant="outline" className="text-[10px] uppercase">{txn.provider}</Badge></td>
                        <td className="px-5 py-4"><StatusBadge status={txn.status} styles={TX_STYLES} labels={TX_LABELS} /></td>
                        <td className="px-5 py-4 text-right text-sm font-black">{formatCurrencyPKR(txn.amount)}</td>
                        <td className="px-5 py-4 text-right text-xs text-muted-foreground">{new Date(txn.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {transactions.length === 0 && (
                      <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-muted-foreground">No transactions found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-5 pb-4">
                <Pagination meta={txMeta} onPage={loadTransactions} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── PLATFORM SETTINGS TAB ─── */}
      {canConfigureGateways && activeTab === 'settings' && <PlatformSettingsTab />}

      {/* Dialogs */}
      {approveTarget && (
        <ApproveDialog payout={approveTarget} onClose={() => setApproveTarget(null)}
          onDone={() => loadPayouts(statusFilter, poMeta.offset)} />
      )}
      {rejectTarget && (
        <RejectDialog payout={rejectTarget} onClose={() => setRejectTarget(null)}
          onDone={() => loadPayouts(statusFilter, poMeta.offset)} />
      )}
    </section>
  );
}
