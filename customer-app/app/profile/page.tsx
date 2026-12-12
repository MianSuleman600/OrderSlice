'use client';

import { AppImage, type ImageData } from '@/src/components/media/AppImage';

import { useEffect, useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { DeliveryZonePicker } from '@/src/components/DeliveryZonePicker';
import { findZonePath, useDeliveryZones } from '@/src/lib/deliveryZones';

import {
  User, MapPin, Plus, Pencil, Trash2, X, Mail, Award, Receipt, AlertTriangle, Camera, Phone, Save,
} from 'lucide-react';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import type { AuthUser } from '@/features/auth/types';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  useAddresses, useCreateAddress, useUpdateAddress, useDeleteAddress,
} from '@/features/profile/hooks/useAddresses';
import { useProfile } from '@/features/profile/hooks/useProfile';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import MobilePageHeader from '@/src/components/MobilePageHeader';
import RequireAuth from '@/src/components/RequireAuth';
import NotificationPreferencesCard from '@/features/notifications/components/NotificationPreferencesCard';
import AccountSettingsSection from '@/src/components/AccountSettingsSection';
import ChangePasswordCard from '@/src/components/ChangePasswordCard';
import SignOutAllDevicesCard from '@/src/components/SignOutAllDevicesCard';
import { cn } from '@/lib/utils';
import apiClient from '@/lib/apiClient';
import { UploadFeedback, takePhoto } from '@/src/lib/media/ImageUploader';
import { IMAGE_ACCEPT, isImageUploadBusy, postImage, uploadLabel, useImageUpload, type ImageUploadState, type UploadResult } from '@/src/lib/media/useImageUpload';

const AddressPinMap = dynamic(() => import('@/src/components/AddressPinMap'), { ssr: false, loading: () => <p>Loading map…</p> });

type AddressFormData = {
  label: string; addressLine1: string; addressLine2: string; city: string; isDefault: boolean;
  zoneId: string | null; latitude: number | null; longitude: number | null;
  landmark: string; isForSomeoneElse: boolean; recipientName: string; recipientPhone: string;
};

const EMPTY_FORM: AddressFormData = {
  label: 'Home', addressLine1: '', addressLine2: '', city: '', isDefault: false,
  zoneId: null, latitude: null, longitude: null, landmark: '', isForSomeoneElse: false,
  recipientName: '', recipientPhone: '',
};

// ─── Confirm Modal ─────────────────────────────────────────────────────────────

function ConfirmModal({ message, onConfirm, onCancel }: { message: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
      <div className="fixed inset-x-4 top-1/2 z-50 mx-auto max-w-sm -translate-y-1/2 rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50">
          <AlertTriangle className="h-6 w-6 text-red-500" />
        </div>
        <p className="text-sm font-semibold text-neutral-900">{message}</p>
        <div className="mt-6 flex gap-3">
          <button onClick={onCancel} className="flex-1 rounded-xl border border-neutral-200 bg-white py-2.5 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50">Cancel</button>
          <button onClick={onConfirm} className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700">Delete</button>
        </div>
      </div>
    </>
  );
}

// ─── Address Form ──────────────────────────────────────────────────────────────

function AddressForm({ form, setForm, editId, onSave, onClose, isSaving }: {
  form: AddressFormData; setForm: (f: AddressFormData) => void; editId: string | null;
  onSave: () => void; onClose: () => void; isSaving: boolean;
}) {
  const zones = useDeliveryZones();
  const [showMap, setShowMap] = useState(false);
  const zonePath = form.zoneId ? findZonePath(zones.data ?? [], form.zoneId) : [];
  const centerZone = [...zonePath].reverse().find(zone => zone.centerLat != null && zone.centerLng != null);
  const pin = form.latitude != null && form.longitude != null ? { lat: form.latitude, lng: form.longitude } : null;
  const mapCenter = pin ?? (centerZone ? { lat: centerZone.centerLat!, lng: centerZone.centerLng! } : { lat: 31.42, lng: 73.08 });
  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-sm" onClick={onClose} />
      <div
        className="fixed inset-x-0 bottom-0 z-[60] mx-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-neutral-200 bg-white p-5 shadow-xl"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 6.5rem)' }}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-neutral-200" />
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-xs font-medium text-neutral-500">Address</p>
            <h3 className="text-lg font-bold text-neutral-900">{editId ? 'Edit Address' : 'Add Address'}</h3>
          </div>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-neutral-100"><X className="h-4 w-4 text-neutral-500" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-neutral-500">Label</label>
            <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Home / Work / Other"
              className="mt-1 h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-sm outline-none transition focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10" />
          </div>
          <div>
            <label className="text-xs font-medium text-neutral-500">Address</label>
            <input value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} placeholder="Street address"
              className="mt-1 h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-sm outline-none transition focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-neutral-500">Address Line 2</label>
              <input value={form.addressLine2} onChange={(e) => setForm({ ...form, addressLine2: e.target.value })} placeholder="Apartment, landmark"
                className="mt-1 h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-sm outline-none transition focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10" />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-500">City</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Lahore"
                className="mt-1 h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-sm outline-none transition focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10" />
            </div>
          </div>
          {zones.isPending && <p className="text-sm text-neutral-600">Loading delivery areas…</p>}
          {zones.isError && <button type="button" className="text-sm underline" onClick={() => void zones.refetch()}>Could not load delivery areas. Retry</button>}
          <DeliveryZonePicker zones={zones.data ?? []} value={form.zoneId} onChange={zone => {
            const path = zone ? findZonePath(zones.data ?? [], zone.id) : [];
            const town = path.find(item => item.level === 'TOWN') ?? zone;
            setForm({ ...form, zoneId: zone?.id ?? null, city: town?.name ?? form.city });
          }} />
          <label className="grid gap-1 text-sm font-medium">Landmark
            <input className="min-h-11 rounded-xl border border-neutral-200 bg-neutral-50 px-3" value={form.landmark} maxLength={255}
              placeholder="Jamia Masjid ke saamne" onChange={event => setForm({ ...form, landmark: event.target.value })} />
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" className="min-h-11 font-semibold text-orange-800" onClick={() => setShowMap(!showMap)}>
              {showMap ? 'Hide map' : pin ? 'Edit delivery pin' : 'Set delivery pin (optional)'}
            </button>
            {pin && <button type="button" className="text-sm underline" onClick={() => setForm({ ...form, latitude: null, longitude: null })}>Remove pin</button>}
          </div>
          {showMap && <AddressPinMap key={form.zoneId ?? 'map'} center={mapCenter} pin={pin}
            onPick={({ lat, lng }) => setForm({ ...form, latitude: lat, longitude: lng })} />}
          <label className="flex gap-2 text-sm font-medium"><input type="checkbox" checked={form.isForSomeoneElse}
            onChange={event => setForm({ ...form, isForSomeoneElse: event.target.checked })} /> Ordering for someone else?</label>
          {form.isForSomeoneElse && <div className="grid gap-2">
            <label className="grid gap-1 text-sm">Recipient name<input required maxLength={120} autoComplete="off" value={form.recipientName}
              className="min-h-11 rounded-xl border border-neutral-200 px-3" onChange={event => setForm({ ...form, recipientName: event.target.value })} /></label>
            <label className="grid gap-1 text-sm">Pakistani mobile number<input required type="tel" placeholder="03XXXXXXXXX" maxLength={30} value={form.recipientPhone}
              className="min-h-11 rounded-xl border border-neutral-200 px-3" onChange={event => setForm({ ...form, recipientPhone: event.target.value })} /></label>
          </div>}
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 hover:bg-neutral-100">
            <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              className="h-4 w-4 rounded border-neutral-300 accent-orange-500" />
            <span className="text-sm font-medium text-neutral-700">Set as default address</span>
          </label>
          <button onClick={onSave} disabled={isSaving}
            className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-600 disabled:opacity-60">
            {isSaving ? 'Saving…' : editId ? 'Update Address' : 'Save Address'}
          </button>
        </div>
      </div>
    </>
  );
}

// ─── Avatar Upload ─────────────────────────────────────────────────────────────

function AvatarUpload({ currentImage, currentUrl, fullName, state, disabled }: {
  currentImage?: ImageData;
  currentUrl: string | null | undefined;
  fullName: string | null | undefined;
  state: ImageUploadState;
  disabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const src = state.previewUrl ?? (currentImage?.src ? currentImage : currentUrl);
  const initial = fullName?.charAt(0)?.toUpperCase() ?? '?';

  return (
    <div className="relative">
      <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-orange-50 text-3xl font-bold text-orange-500">
        {src ? (
          <AppImage image={src} alt={fullName ?? ''} sizes="80px" aspectRatio="1/1" fallback="avatar" />
        ) : (
          initial
        )}
      </div>
      <button type="button" disabled={disabled} aria-label="Upload profile photo" onClick={() => inputRef.current?.click()}
        className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white shadow-sm transition hover:bg-neutral-50">
        <Camera className="h-4 w-4 text-neutral-500" />
      </button>
      <input ref={inputRef} type="file" accept={IMAGE_ACCEPT} className="hidden" disabled={disabled} onChange={event => {
        const file = takePhoto(event);
        if (file) void state.upload(file);
      }} />
    </div>
  );
}

// ─── Profile Content ───────────────────────────────────────────────────────────

function ProfileContent() {
  const { user, isLoading: authLoading, refetch } = useCustomer();
  const queryClient = useQueryClient();
  const { data: addresses, isLoading: addrLoading } = useAddresses();
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const deleteAddress = useDeleteAddress();
  const { updateProfile, isUpdating } = useProfile();

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormData>(EMPTY_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Profile edit state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const startEditing = () => {
    setEditName(user?.fullName ?? '');
    setEditPhone(user?.phone ?? '');
    setEditing(true);
  };

  const avatarUpload = useImageUpload({
    folder: 'avatar',
    send: async (file, transfer) => {
      const endpoint = new URL('/api/v1/customer/users/profile/avatar', window.location.origin).href;
      const body = await postImage<{ data?: Partial<UploadResult> & { avatarUrl?: string } }>(apiClient, endpoint, file, transfer);
      const url = body.data?.avatarUrl;
      if (!url) throw new Error('The server did not return an image URL.');
      // Older backends returned only the public URL for a fixed 256 × 256 crop.
      const pathname = new URL(url, window.location.origin).pathname;
      return {
        url,
        assetId: body.data?.assetId,
        key: body.data?.key ?? pathname.replace(/^\/storage\/v1\/object\/public\/shop-images\//, ''),
        width: body.data?.width ?? 256,
        height: body.data?.height ?? 256,
      };
    },
    onSuccess: ({ url }) => {
      void queryClient.cancelQueries({ queryKey: ['auth-user'], exact: true });
      queryClient.setQueryData<AuthUser | null>(['auth-user'], current =>
        current && current.id === user?.id ? { ...current, avatarUrl: url, avatar: undefined } : current,
      );
      void refetch();
    },
    onError: () => toast.error('Photo upload failed, please try again'),
  });
  const { reset: resetAvatar } = avatarUpload;
  useEffect(() => resetAvatar(), [resetAvatar, user?.id]);
  const uploadingAvatar = isImageUploadBusy(avatarUpload.status);

  const saveProfile = () => {
    if (uploadingAvatar || isUpdating) return;
    updateProfile.mutate({ fullName: editName.trim(), phone: editPhone.trim() || undefined }, {
      onSuccess: () => { setEditing(false); refetch(); },
    });
  };


  function openAddForm() { setEditId(null); setForm(EMPTY_FORM); setShowForm(true); }
  function openEditForm(addr: NonNullable<typeof addresses>[number]) {
    setEditId(addr.id);
    setForm({
      label: addr.label, addressLine1: addr.addressLine1, addressLine2: addr.addressLine2 ?? '', city: addr.city, isDefault: addr.isDefault,
      zoneId: addr.zoneId ?? null, latitude: addr.latitude, longitude: addr.longitude, landmark: addr.landmark ?? '',
      isForSomeoneElse: addr.isForSomeoneElse ?? false, recipientName: addr.recipientName ?? '', recipientPhone: addr.recipientPhone ?? '',
    });
    setShowForm(true);
  }
  function handleSave() {
    if (!form.addressLine1.trim() || !form.city.trim()) { toast.error('Enter the address and city.'); return; }
    if (form.isForSomeoneElse && (!form.recipientName.trim() || !/^(03|\+923)\d{9}$/.test(form.recipientPhone.replace(/[\s()-]/g, '')))) {
      toast.error("Enter the recipient's name and Pakistani mobile number."); return;
    }
    const payload = { ...form, label: form.label.trim() || 'Home', addressLine1: form.addressLine1.trim(), addressLine2: form.addressLine2.trim(), city: form.city.trim() };
    if (editId) { updateAddress.mutate({ id: editId, data: payload }, { onSuccess: () => { setShowForm(false); setEditId(null); } }); return; }
    createAddress.mutate(payload, { onSuccess: () => setShowForm(false) });
  }
  function handleDeleteConfirm() { if (!confirmDeleteId) return; deleteAddress.mutate(confirmDeleteId, { onSettled: () => setConfirmDeleteId(null) }); }

  return (
    <>
      {confirmDeleteId && <ConfirmModal message="Delete this address? This action cannot be undone." onConfirm={handleDeleteConfirm} onCancel={() => setConfirmDeleteId(null)} />}
      {showForm && <AddressForm form={form} setForm={setForm} editId={editId} onSave={handleSave} onClose={() => setShowForm(false)} isSaving={createAddress.isPending || updateAddress.isPending} />}

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-32 pt-3 lg:pt-6">
        <div className="hidden lg:block mb-6">
          <h1 className="font-display text-2xl font-bold text-foreground">Personal Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage your account details and addresses</p>
        </div>

        {authLoading ? (
          <div className="space-y-4">
            <div className="h-36 animate-pulse rounded-2xl bg-neutral-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-neutral-100" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Profile Card with Avatar + Edit */}
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-5">
                <AvatarUpload key={user?.id} currentImage={user?.avatar} currentUrl={user?.avatarUrl} fullName={user?.fullName} state={avatarUpload} disabled={isUpdating} />
                <div className="min-w-0 flex-1">
                  {editing ? (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-medium text-neutral-500">Full Name</label>
                        <input value={editName} onChange={(e) => setEditName(e.target.value)}
                          className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm outline-none focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10" />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-neutral-500">Phone</label>
                        <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="03XX-XXXXXXX"
                          className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm outline-none focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-500/10" />
                      </div>
                      <div className="flex gap-2">
                        <button onClick={saveProfile} disabled={isUpdating || uploadingAvatar}
                          className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50">
                          <Save className="h-3.5 w-3.5" /> {uploadingAvatar ? uploadLabel(avatarUpload.progress) : isUpdating ? 'Saving…' : 'Save'}
                        </button>
                        <button onClick={() => setEditing(false)} className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-50">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-neutral-900">{user?.fullName ?? 'Customer'}</h2>
                        <button onClick={startEditing} className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-orange-500">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {user?.email && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-neutral-500">
                          <Mail className="h-3.5 w-3.5" /> {user.email}
                        </p>
                      )}
                      {user?.phone && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-neutral-500">
                          <Phone className="h-3.5 w-3.5" /> {user.phone}
                        </p>
                      )}
                      {user?.emailVerified && (
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700">Verified</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-4 flex gap-2 border-t border-neutral-100 pt-4">
                <Link href="/orders" className="flex items-center gap-2 rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-600 transition hover:border-orange-200 hover:text-orange-600">
                  <Receipt className="h-3.5 w-3.5" /> My Orders
                </Link>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium text-neutral-500">Verification</p>
                <p className="mt-1 text-xl font-bold text-neutral-900">{user?.emailVerified ? 'Verified' : 'Pending'}</p>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium text-neutral-500">Loyalty Points</p>
                <p className="mt-1 text-xl font-bold text-orange-600">{('loyalty' in (user ?? {}) ? ((user as Record<string, unknown>).loyalty as Record<string, unknown> | null)?.pointsBalance : 0) as number ?? 0} pts</p>
              </div>
            </div>

            <UploadFeedback state={avatarUpload} disabled={isUpdating} />

            {/* Addresses */}
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 id="addresses" className="scroll-mt-20 text-sm font-semibold text-neutral-900">Saved Addresses</h3>
                  <p className="text-xs text-neutral-500">{addresses?.length ?? 0} address{(addresses?.length ?? 0) !== 1 ? 'es' : ''}</p>
                </div>
                <button onClick={openAddForm} className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-600">
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>

              {addrLoading ? (
                <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-neutral-100" />)}</div>
              ) : !addresses || addresses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-200 px-4 py-8 text-center">
                  <MapPin className="mx-auto mb-2 h-6 w-6 text-neutral-300" />
                  <p className="text-sm text-neutral-500">No addresses saved yet.</p>
                  <button onClick={openAddForm} className="mt-3 text-sm font-semibold text-orange-600 hover:underline">Add your first address</button>
                </div>
              ) : (
                <div className="space-y-2">
                  {addresses.map((addr) => (
                    <div key={addr.id} className="flex items-start justify-between rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-neutral-900">{addr.label}</p>
                          {addr.isDefault && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">Default</span>}
                        </div>
                        <p className="mt-0.5 text-sm text-neutral-500">{addr.addressLine1}, {addr.city}</p>
                      </div>
                      <div className="ml-3 flex items-center gap-1">
                        <button onClick={() => openEditForm(addr)} className="rounded-lg p-2 text-neutral-400 transition hover:bg-white hover:text-neutral-700"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setConfirmDeleteId(addr.id)} className="rounded-lg p-2 text-neutral-400 transition hover:bg-white hover:text-red-500"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notification Preferences */}
            <NotificationPreferencesCard />

            {/* Password & sessions */}
            {!user?.isGuest && <ChangePasswordCard hasPassword={user?.hasPassword ?? true} />}
            {!user?.isGuest && <SignOutAllDevicesCard />}

            {/* App Preferences, Support, Legal & Account Deletion */}
            <AccountSettingsSection
              hasPassword={user?.isGuest ? false : (user?.hasPassword ?? true)}
            />
          </div>
        )}
      </main>
    </>
  );
}

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>
      <MobilePageHeader title="Personal Profile" backHref="/" />
      <RequireAuth gateIcon={User} gateHeading="Sign in to view your profile" gateBody="Manage your account, saved addresses, and orders.">
        <ProfileContent />
      </RequireAuth>
      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
      <MobileBottomNav />
    </div>
  );
}
