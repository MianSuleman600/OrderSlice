'use client';

import { Bell, Tag } from 'lucide-react';
import { useState } from 'react';
import { useNotificationContext } from '@/src/providers/NotificationProvider';
import toast from 'react-hot-toast';
import { useNotificationPreferences, useUpdateNotificationPreferences } from '../hooks/useNotifications';
import type { NotificationPreferences } from '../api/notificationApi';

function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-orange-500' : 'bg-neutral-300'}`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`}
      />
    </button>
  );
}

const ROWS: { key: keyof NotificationPreferences; icon: typeof Bell; title: string; desc: string }[] = [
  { key: 'notifyOrderUpdates', icon: Bell, title: 'Order updates', desc: 'Accepted, preparing, on the way, delivered' },
  { key: 'notifyPromotions', icon: Tag, title: 'Promotions & offers', desc: 'Deals and announcements from shops you follow' },
];

export default function NotificationPreferencesCard() {
  const { data: prefs, isLoading, isError, refetch } = useNotificationPreferences();
  const update = useUpdateNotificationPreferences();
  const { permissionStatus, requestPermission } = useNotificationContext();
  const [enabling, setEnabling] = useState(false);

  async function enableBrowserNotifications() {
    setEnabling(true);
    try {
      if (await requestPermission()) toast.success('Browser notifications enabled.');
      else toast.error('Could not enable browser notifications. Check your browser permissions and try again.');
    } finally {
      setEnabling(false);
    }
  }

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-neutral-900">Notification Preferences</h3>
        <p className="text-xs text-neutral-500">Choose what push notifications you receive</p>
      </div>
      {permissionStatus === 'unsupported' && <p className="mb-3 text-xs text-neutral-600">Browser notifications are unavailable here. You can still use the in-app inbox.</p>}
      {permissionStatus === 'denied' && <p className="mb-3 text-xs text-neutral-600">Browser notifications are blocked. Allow them in your browser’s site settings.</p>}
      {(permissionStatus === 'default' || permissionStatus === 'granted') && (
        <button type="button" disabled={enabling} onClick={() => void enableBrowserNotifications()} className="mb-3 min-h-11 text-sm font-semibold underline disabled:opacity-50">
          {enabling ? 'Connecting…' : permissionStatus === 'granted' ? 'Reconnect browser notifications' : 'Enable browser notifications'}
        </button>
      )}

      {isError && !prefs ? (
        <div role="alert" className="text-sm"><p>Could not load notification preferences.</p><button type="button" className="mt-2 underline" onClick={() => void refetch()}>Try again</button></div>
      ) : isLoading || !prefs ? (
        <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-100" />)}</div>
      ) : (
        <div className="space-y-2">
          {ROWS.map(({ key, icon: Icon, title, desc }) => (
            <div key={key} className="flex items-center justify-between rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-500">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-900">{title}</p>
                  <p className="truncate text-xs text-neutral-500">{desc}</p>
                </div>
              </div>
              <Toggle
                label={title}
                checked={prefs[key]}
                disabled={update.isPending}
                onChange={(v) => update.mutate({ [key]: v })}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
