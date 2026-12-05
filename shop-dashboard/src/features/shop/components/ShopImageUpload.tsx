'use client';

import { AppImage } from '@/src/components/media/AppImage';
import { ChangeEvent, useId, useState } from 'react';
import { ImageIcon, UploadCloud, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ButtonLoadingContent } from '@/components/ui/loading';

interface ShopImageUploadProps {
  label: string;
  hint: string;
  value?: string;
  isUploading?: boolean;
  aspect: 'logo' | 'banner';
  onUpload: (file: File) => Promise<void>;
  onRemove: () => void;
}

const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export function ShopImageUpload({
  label,
  hint,
  value,
  isUploading = false,
  aspect,
  onUpload,
  onRemove,
}: ShopImageUploadProps) {
  const inputId = useId();
  const [error, setError] = useState('');

  const validate = (file: File): string | null => {
    if (!ACCEPTED_MIME.includes(file.type)) {
      return 'Only JPG, PNG, or WEBP allowed';
    }
    if (file.size > MAX_FILE_SIZE) {
      return 'Image must be under 5MB';
    }
    return null;
  };

  const handleChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const invalid = validate(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    setError('');
    await onUpload(file);
  };

  const previewClass =
    aspect === 'logo' ? 'relative h-24 w-24 shrink-0 overflow-hidden rounded-full' : 'relative h-36 w-full overflow-hidden rounded-lg';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        {value && !isUploading && (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="h-7 px-2 text-xs">
            <X className="h-3.5 w-3.5 mr-1" />
            Remove
          </Button>
        )}
      </div>

      <div
        className={cn(
          'border border-dashed border-border bg-muted/20 p-3 flex items-center gap-3',
          aspect === 'logo' ? 'rounded-full w-fit' : 'rounded-lg'
        )}
      >
        {value ? (
          <div className={previewClass}>
            <AppImage image={value} alt={label} fill sizes={aspect === "logo" ? "96px" : "92vw"} fallback="shop" />
          </div>
        ) : (
          <div
            className={cn(
              'flex items-center justify-center border border-border bg-background text-muted-foreground',
              aspect === 'logo' ? 'h-24 w-24 rounded-full' : 'h-36 w-full rounded-lg'
            )}
          >
            <ImageIcon className="h-5 w-5" />
          </div>
        )}

        <div className={aspect === 'logo' ? 'min-w-[180px]' : ''}>
          <label htmlFor={inputId}>
            <Button type="button" variant="outline" size="sm" asChild disabled={isUploading}>
              <span className="cursor-pointer">
                {isUploading ? (
                  <ButtonLoadingContent label="Uploading..." />
                ) : (
                  <>
                    <UploadCloud className="h-3.5 w-3.5 mr-1" />
                    Upload from gallery
                  </>
                )}
              </span>
            </Button>
          </label>
          <input id={inputId} type="file" accept="image/*" className="hidden" onChange={handleChange} />
          <p className="text-[11px] mt-2 text-muted-foreground">{hint}</p>
          {error && <p className="text-[11px] mt-1 text-destructive">{error}</p>}
        </div>
      </div>
    </div>
  );
}
