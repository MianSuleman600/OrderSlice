'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mail, Phone, Save, Camera, User } from 'lucide-react';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { type ProfileData } from '@/types/profile';

export default function AdminProfile() {
  const [formData, setFormData] = useState<Partial<ProfileData>>({});
  const [bannerUrl, setBannerUrl] = useState<string>('');
  const [uploadingField, setUploadingField] = useState<'avatar' | 'banner' | null>(null);

  const bannerInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useProfile();
  const updateProfileMutation = useUpdateProfile();

  const resolvedProfile: ProfileData = {
    fullName: formData.fullName ?? data?.fullName ?? '',
    email: formData.email ?? data?.email ?? '',
    phone: formData.phone ?? data?.phone ?? '',
    avatarUrl: formData.avatarUrl ?? data?.avatarUrl ?? '',
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileMutation.mutate({ ...resolvedProfile, bannerUrl: bannerUrl || undefined });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((current) => ({ ...current, [e.target.name]: e.target.value }));
  };

  const handleFileUpload = async (field: 'avatar' | 'banner', file: File) => {
    setUploadingField(field);
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (field === 'avatar') {
          setFormData((prev) => ({ ...prev, avatarUrl: result }));
        } else {
          setBannerUrl(result);
        }
        setUploadingField(null);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Upload failed:', error);
      setUploadingField(null);
    }
  };

  const handleFileChange = (field: 'avatar' | 'banner') => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileUpload(field, file);
    }
    event.target.value = '';
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-20">
      <section className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
        <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange('banner')} />
        <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange('avatar')} />

        <div
          role="button"
          tabIndex={0}
          className="group relative h-40 cursor-pointer bg-muted/50 sm:h-56 md:h-64"
          onClick={() => bannerInputRef.current?.click()}
        >
          {bannerUrl ? (
            <Image src={bannerUrl} alt="Cover" fill unoptimized className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-bold uppercase tracking-widest text-muted-foreground/40">
              Click to upload cover image
            </div>
          )}
          <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
          <div className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/90 shadow-lg backdrop-blur-md">
            {uploadingField === 'banner' ? (
              <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-primary"></div>
            ) : (
              <Camera className="h-4 w-4 text-foreground" />
            )}
          </div>
        </div>

        <div className="relative px-6 pb-6 pt-16 sm:pt-0">
          <div
            className="group absolute -top-12 left-1/2 h-28 w-28 -translate-x-1/2 cursor-pointer overflow-hidden rounded-3xl border-4 border-card bg-muted shadow-xl transition-transform hover:scale-105 sm:left-8 sm:h-32 sm:w-32 sm:translate-x-0"
            onClick={() => avatarInputRef.current?.click()}
          >
            {resolvedProfile.avatarUrl ? (
              <Image src={resolvedProfile.avatarUrl} alt="Profile" fill unoptimized className="object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-primary/10">
                <User className="h-8 w-8 text-primary" />
              </div>
            )}
            <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/30">
              {uploadingField === 'avatar' ? (
                <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-white"></div>
              ) : (
                <Camera className="h-6 w-6 text-white opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </div>
          </div>

          <div className="mt-2 text-center sm:ml-40 sm:mt-4 sm:text-left">
            <h2 className="text-xl font-black text-foreground">{resolvedProfile.fullName || 'Admin User'}</h2>
            <div className="mt-1 flex flex-col gap-1 text-sm font-medium text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
              <div className="flex items-center gap-1">
                <Mail className="h-3 w-3" />
                <span>{resolvedProfile.email}</span>
              </div>
              {resolvedProfile.phone && (
                <>
                  <span className="hidden sm:block">&middot;</span>
                  <div className="flex items-center gap-1">
                    <Phone className="h-3 w-3" />
                    <span>{resolvedProfile.phone}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-8 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="space-y-6">
          <div>
            <h3 className="mb-6 flex items-center gap-2 text-lg font-bold">
              <User className="h-5 w-5" />
              Personal Information
            </h3>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Full Name *
                  </label>
                  <Input
                    className="h-12 rounded-xl border-border bg-muted/30 focus:ring-primary/20"
                    name="fullName"
                    value={resolvedProfile.fullName}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Email Address *
                  </label>
                  <Input
                    className="h-12 rounded-xl border-border bg-muted/30 focus:ring-primary/20"
                    name="email"
                    type="email"
                    value={resolvedProfile.email}
                    onChange={handleChange}
                    placeholder="Enter your email"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  Phone Number
                </label>
                <Input
                  className="h-12 rounded-xl border-border bg-muted/30 focus:ring-primary/20"
                  name="phone"
                  value={resolvedProfile.phone}
                  onChange={handleChange}
                  placeholder="Enter your phone number"
                />
              </div>

              <div className="flex justify-end border-t border-border/50 pt-4">
                <Button
                  type="submit"
                  disabled={updateProfileMutation.isPending || uploadingField !== null}
                  className="h-12 rounded-xl bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-transform hover:scale-[1.02]"
                >
                  {updateProfileMutation.isPending ? (
                    <>
                      <div className="mr-2 h-4 w-4 animate-spin rounded-full border-b-2 border-white"></div>
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
