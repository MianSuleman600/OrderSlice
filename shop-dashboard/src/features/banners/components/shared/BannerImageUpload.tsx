'use client';

import { ImageUploader } from '@/src/lib/media/ImageUploader';
import type { ImageUploadState } from '@/src/lib/media/useImageUpload';

export function BannerImageUpload({ value, onChange, state, alt, disabled }: {
  value?: string;
  onChange: (url: string) => void;
  state: ImageUploadState;
  alt?: string;
  disabled?: boolean;
}) {
  return <ImageUploader value={value} state={state} alt={alt} disabled={disabled} onRemove={() => onChange('')} previewClassName="aspect-16/5" />;
}
