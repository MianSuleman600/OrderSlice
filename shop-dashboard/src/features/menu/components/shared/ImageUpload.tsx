'use client';

import { ImageUploader } from '@/src/lib/media/ImageUploader';
import type { ImageUploadState } from '@/src/lib/media/useImageUpload';

export function ImageUpload({ value, onChange, state, alt, disabled }: {
  value?: string;
  onChange: (url: string) => void;
  state: ImageUploadState;
  alt?: string;
  disabled?: boolean;
}) {
  // The form persists the removal on save and the server releases the previous asset.
  return <ImageUploader value={value} state={state} alt={alt} disabled={disabled} onRemove={() => onChange('')} />;
}
