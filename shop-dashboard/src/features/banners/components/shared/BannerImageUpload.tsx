'use client';

import Image from 'next/image';
import { useState, useCallback, useId, useRef } from 'react';
import { X, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BANNER_IMAGE_CONSTRAINTS } from '@/src/features/banners/utils/constants';
import { cn } from '@/lib/utils';
import { LoadingSpinner } from '@/components/ui/loading';

interface BannerImageUploadProps {
  value?: string;
  onChange: (url: string) => void;
  onUpload: (file: File) => Promise<{ url: string; key: string }>;
  isUploading: boolean;
}

export function BannerImageUpload({ value, onChange, onUpload, isUploading }: BannerImageUploadProps) {
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = localPreview ?? value ?? null;

  const handleFile = useCallback(
    async (file: File) => {
      if (!BANNER_IMAGE_CONSTRAINTS.acceptedFormats.includes(file.type)) {
        setError('Please upload a JPG, PNG, or WebP image.');
        return;
      }

      if (file.size > BANNER_IMAGE_CONSTRAINTS.maxSize) {
        setError('Image size must be less than 5MB.');
        return;
      }

      setError(null);

      const reader = new FileReader();
      reader.onloadend = () => setLocalPreview(reader.result as string);
      reader.readAsDataURL(file);

      try {
        const result = await onUpload(file);
        if (!result?.url) {
          throw new Error('Upload did not return an image URL');
        }
        onChange(result.url);
        setLocalPreview(null);
      } catch {
        setLocalPreview(null);
        setError('Upload succeeded but the preview URL was not usable.');
      }
    },
    [onChange, onUpload]
  );

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLocalPreview(null);
    setError(null);
    onChange('');
  };

  return (
    <div className="group relative space-y-2">
      {preview ? (
        <div className="relative aspect-16/5 w-full overflow-hidden rounded-2xl border border-border bg-muted/30">
          <Image
            src={preview}
            alt="Banner preview"
            fill
            unoptimized
            sizes="100vw"
            className="object-cover"
          />

          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity" />

          {!isUploading && (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="absolute top-3 right-3 h-8 w-8 rounded-full shadow-xl"
              onClick={handleRemove}
            >
              <X className="w-4 h-4" />
            </Button>
          )}

          {isUploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[2px]">
              <LoadingSpinner size="md" className="text-primary" />
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
          }}
          className={cn(
            'relative flex aspect-16/5 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all duration-200',
            dragActive
              ? 'border-primary bg-primary/5'
              : 'border-border bg-muted/20 hover:bg-muted/40 hover:border-primary/50'
          )}
        >
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept={BANNER_IMAGE_CONSTRAINTS.acceptedMimeTypes}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            disabled={isUploading}
          />

          <div className="flex flex-col items-center gap-2">
            {isUploading ? (
              <LoadingSpinner size="md" className="text-primary" />
            ) : (
              <div className="p-3 rounded-full bg-background border border-border shadow-sm group-hover:scale-110 transition-transform">
                <UploadCloud className="h-6 w-6 text-primary" />
              </div>
            )}

            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                {isUploading ? 'Uploading...' : 'Upload Banner'}
              </p>
              <p className="text-[10px] font-medium text-muted-foreground mt-1">
                16:5 Ratio - Max 5MB (JPG, PNG, WebP)
              </p>
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-[10px] text-destructive">{error}</p>}
    </div>
  );
}