'use client';

import { useState, useEffect, useCallback } from 'react';
import { Smartphone, Loader2, Plus, X, CheckCircle2, AlertCircle, Link2, Link2Off, RefreshCw, ShieldCheckIcon, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { paymentService } from '@/src/features/payments/services/paymentService';
import type { PaymentGatewayInfo, GatewayConfigForm } from '@/src/features/payments/types';

interface GatewayDef {
  key: string;
  label: string;
  caption: string;
  docsHint: string;
  /** Label for the merchant-identifier field (Merchant ID vs Store ID). */
  merchantLabel: string;
  merchantPlaceholder: string;
  /** Label for the secret field (Password vs Hash Key). */
  secretLabel: string;
  /** Optional third credential (JazzCash Integrity Salt → stored as apiKey). */
  saltLabel?: string;
  saltPlaceholder?: string;
  saltHint?: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
}

const GATEWAYS: GatewayDef[] = [
  {
    key: 'jazzcash',
    label: 'JazzCash',
    caption: 'Accept payments via JazzCash mobile wallet',
    docsHint: 'Enter your Merchant ID, Password & Integrity Salt from the JazzCash portal',
    merchantLabel: 'Merchant ID',
    merchantPlaceholder: 'e.g. MC123456',
    secretLabel: 'Password',
    saltLabel: 'Integrity Salt',
    saltPlaceholder: 'e.g. 3w3ew23x12',
    saltHint: 'Used to sign requests (Hash). Found next to your Password in the portal.',
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    textColor: 'text-red-700',
  },
  {
    key: 'easypaisa',
    label: 'EasyPaisa',
    caption: 'Accept payments via EasyPaisa account',
    docsHint: 'Enter your Store ID & Hash Key from the EasyPaisa (Easypay) portal',
    merchantLabel: 'Store ID',
    merchantPlaceholder: 'e.g. 12345',
    secretLabel: 'Hash Key (16 characters)',
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
    textColor: 'text-green-700',
  },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function StatusPill({ connected, isTestMode }: { connected: boolean; isTestMode: boolean }) {
  if (!connected) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[10px] font-bold text-neutral-500">
        <span className="h-1.5 w-1.5 rounded-full bg-neutral-400" />
        Disconnected
      </span>
    );
  }
  if (isTestMode) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Connected (Sandbox)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Connected (Production)
    </span>
  );
}

function ConnectModal({ gateway, config, onClose, onSaved }: {
  gateway: GatewayDef;
  config: PaymentGatewayInfo | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<GatewayConfigForm>({
    merchantId: '',
    secretKey: '',
    apiKey: '',
    isTestMode: true,
  });
  const [saving, setSaving] = useState(false);
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    if (config) {
      setForm((prev) => ({ ...prev, isTestMode: config.isTestMode }));
    }
  }, [config]);

  const handleSave = async () => {
    if (!form.merchantId.trim()) {
      toast.error('Merchant ID is required');
      return;
    }
    if (!form.secretKey.trim() && !config) {
      toast.error(`${gateway.secretLabel} is required`);
      return;
    }
    if (gateway.saltLabel && !form.apiKey?.trim() && !config) {
      toast.error(`${gateway.saltLabel} is required`);
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        merchantId: form.merchantId.trim(),
        isTestMode: form.isTestMode,
      };
      if (form.secretKey.trim()) payload.secretKey = form.secretKey.trim();
      if (form.apiKey?.trim()) payload.apiKey = form.apiKey.trim();

      await paymentService.saveGatewayConfig(gateway.key, payload as any);
      toast.success(`${gateway.label} configured successfully`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className={`rounded-xl ${gateway.bgColor} p-2.5`}>
              <Smartphone className={`h-5 w-5 ${gateway.color}`} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">{config ? 'Update' : 'Connect'} {gateway.label}</h3>
              <p className="text-xs text-muted-foreground">{gateway.docsHint}</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{gateway.merchantLabel}</Label>
            <Input
              className="h-11 rounded-xl bg-muted/30 font-mono font-bold"
              placeholder={gateway.merchantPlaceholder}
              value={form.merchantId}
              onChange={(e) => setForm((p) => ({ ...p, merchantId: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{gateway.secretLabel}</Label>
            <div className="relative">
              <Input
                className="h-11 rounded-xl bg-muted/30 font-mono font-bold pr-10"
                type={showSecret ? 'text' : 'password'}
                placeholder={config ? 'Leave blank to keep current' : `Enter your ${gateway.secretLabel.toLowerCase()}`}
                value={form.secretKey}
                onChange={(e) => setForm((p) => ({ ...p, secretKey: e.target.value }))}
              />
              <button
                type="button"
                onClick={() => setShowSecret((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {gateway.saltLabel && (
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{gateway.saltLabel}</Label>
              <Input
                className="h-11 rounded-xl bg-muted/30 font-mono font-bold"
                placeholder={config ? 'Leave blank to keep current' : gateway.saltPlaceholder}
                value={form.apiKey ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, apiKey: e.target.value }))}
              />
              {gateway.saltHint && <p className="text-[11px] text-muted-foreground ml-1">{gateway.saltHint}</p>}
            </div>
          )}

          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3">
            <Switch
              id="test-mode"
              checked={form.isTestMode}
              onCheckedChange={(v) => setForm((p) => ({ ...p, isTestMode: v }))}
            />
            <Label htmlFor="test-mode" className="text-sm font-medium text-foreground cursor-pointer">
              Sandbox / Test Mode
              <p className="text-xs text-muted-foreground font-normal">Use test credentials while developing</p>
            </Label>
          </div>

          <Button
            className="h-11 w-full rounded-xl font-bold"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {saving ? 'Saving...' : config ? 'Update Configuration' : 'Connect Gateway'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function DisconnectDialog({ gateway, onClose, onDisconnected }: {
  gateway: GatewayDef;
  onClose: () => void;
  onDisconnected: () => void;
}) {
  const [disconnecting, setDisconnecting] = useState(false);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await paymentService.deleteGatewayConfig(gateway.key);
      toast.success(`${gateway.label} disconnected successfully`);
      onDisconnected();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to disconnect');
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-4">
          <div className="rounded-full bg-red-50 p-2.5">
            <AlertCircle className="h-5 w-5 text-red-500" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-bold text-foreground">Disconnect {gateway.label}?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              This will remove all saved credentials. Customers will not be able to pay using {gateway.label} until you reconnect.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={disconnecting}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="rounded-xl font-bold"
            onClick={handleDisconnect}
            disabled={disconnecting}
          >
            {disconnecting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {disconnecting ? 'Disconnecting...' : 'Yes, Disconnect'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function GatewayCard({ gateway, config, onEdit, onDisconnect }: {
  gateway: GatewayDef;
  config: PaymentGatewayInfo | null;
  onEdit: () => void;
  onDisconnect: () => void;
}) {
  const connected = config !== null && config.isActive;

  return (
    <div className={`rounded-2xl border ${connected ? gateway.borderColor : 'border-border'} bg-card p-5 sm:p-6 transition-all hover:shadow-md`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className={`rounded-xl ${connected ? gateway.bgColor : 'bg-muted'} p-2.5 shrink-0`}>
            <Smartphone className={`h-5 w-5 ${connected ? gateway.color : 'text-muted-foreground'}`} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">{gateway.label}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{gateway.caption}</p>
            <div className="mt-2">
              <StatusPill connected={connected} isTestMode={config?.isTestMode ?? false} />
            </div>
            {config && (
              <p className="text-[10px] text-muted-foreground mt-2">
                Configured {formatDate(config.createdAt)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {connected ? (
            <>
              <Button variant="outline" size="sm" className="rounded-xl text-xs font-bold" onClick={onEdit}>
                <RefreshCw className="h-3.5 w-3.5 mr-1" /> Update
              </Button>
              <Button variant="destructive" size="sm" className="rounded-xl text-xs font-bold" onClick={onDisconnect}>
                <Link2Off className="h-3.5 w-3.5 mr-1" /> Disconnect
              </Button>
            </>
          ) : (
            <Button size="sm" className="rounded-xl text-xs font-bold" onClick={onEdit}>
              <Link2 className="h-3.5 w-3.5 mr-1" /> Connect
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function GatewayManagementCards() {
  const [configs, setConfigs] = useState<PaymentGatewayInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [activeDisconnect, setActiveDisconnect] = useState<string | null>(null);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setConfigs(await paymentService.getGatewayConfigs());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadConfigs(); }, [loadConfigs]);

  const getConfig = (key: string) => configs.find((c) => c.provider === key) ?? null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <AlertCircle className="h-8 w-8 mx-auto text-red-500 mb-2" />
        <p className="font-bold text-red-700">Failed to load gateway configurations</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={loadConfigs}>
          <RefreshCw className="h-4 w-4 mr-1" /> Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {GATEWAYS.map((gateway) => (
        <GatewayCard
          key={gateway.key}
          gateway={gateway}
          config={getConfig(gateway.key)}
          onEdit={() => setActiveModal(gateway.key)}
          onDisconnect={() => setActiveDisconnect(gateway.key)}
        />
      ))}

      {activeModal && (
        <ConnectModal
          gateway={GATEWAYS.find((g) => g.key === activeModal)!}
          config={getConfig(activeModal)}
          onClose={() => setActiveModal(null)}
          onSaved={loadConfigs}
        />
      )}

      {activeDisconnect && (
        <DisconnectDialog
          gateway={GATEWAYS.find((g) => g.key === activeDisconnect)!}
          onClose={() => setActiveDisconnect(null)}
          onDisconnected={loadConfigs}
        />
      )}
    </div>
  );
}
