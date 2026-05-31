// src/features/menu/components/category/ImageUpload.tsx
/**
 * PURPOSE: Handle image file selection, preview, and upload
 * USED BY: CategoryFormDialog for category image upload
 * FEATURES: Drag & drop, file validation, preview, loading state
 */

// src/features/menu/components/category/ImageUpload.tsx
'use client';

import { useState, useCallback, useId } from 'react';
import { X, ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IMAGE_CONSTRAINTS } from '@/src/features/menu/utils/constants';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import { LoadingSpinner } from '@/components/ui/loading';

interface ImageUploadProps {
  value?: string;
  onChange: (url: string) => void;
  onUpload: (file: File) => Promise<{ url: string; key: string }>;
  isUploading: boolean;
}

export function ImageUpload({ value, onChange, onUpload, isUploading }: ImageUploadProps) {
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const inputId = useId();
  const preview = localPreview ?? value ?? null;

  const validateFile = (file: File): string | null => {
    if (!IMAGE_CONSTRAINTS.acceptedFormats.includes(file.type)) {
      return 'Please upload a JPEG, PNG, or WebP image';
    }
    if (file.size > IMAGE_CONSTRAINTS.maxSize) {
      return 'Image size must be less than 5MB';
    }
    return null;
  };

  const handleFile = useCallback(
    async (file: File) => {
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }
      setError(null);

      // Show preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalPreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      // Upload file
      try {
        const result = await onUpload(file);
        onChange(result.url);
      } catch {
        setLocalPreview(null);
        setError('Upload failed. Please try again.');
      }
    },
    [onChange, onUpload]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);

      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFile(e.dataTransfer.files[0]);
      }
    },
    [handleFile]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      e.preventDefault();
      if (e.target.files && e.target.files[0]) {
        handleFile(e.target.files[0]);
      }
    },
    [handleFile]
  );

  const handleRemove = () => {
    setLocalPreview(null);
    setError(null);
    onChange('');
  };

  return (
    <div className="space-y-2">
      {preview ? (
        <div className="relative">
          <Image
            src={preview}
            alt="Uploaded image preview"
            width={800}
            height={192}
            className="w-full h-48 object-cover rounded-lg border border-border"
          />
          {!isUploading && (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2"
              onClick={handleRemove}
            >
              <X className="w-4 h-4" />
            </Button>
          )}
          {isUploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-lg">
              <LoadingSpinner size="md" className="text-primary" />
            </div>
          )}
        </div>
      ) : (
        <div
          className={cn(
            'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors bg-muted/20',
            dragActive
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-primary/50 hover:bg-accent/50'
          )}
          onDragEnter={() => setDragActive(true)}
          onDragLeave={() => setDragActive(false)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => document.getElementById(inputId)?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              document.getElementById(inputId)?.click();
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Upload image"
        >
          <input
            id={inputId}
            type="file"
            accept={IMAGE_CONSTRAINTS.acceptedMimeTypes}
            className="hidden"
            onChange={handleChange}
            disabled={isUploading}
          />
          <div className="flex flex-col items-center gap-2">
            {isUploading ? (
              <LoadingSpinner size="lg" className="text-primary" />
            ) : (
              <ImageIcon className="w-12 h-12 text-muted-foreground" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {isUploading ? 'Uploading...' : 'Click or drag image to upload'}
              </p>
              <p className="text-xs text-muted-foreground">JPEG, PNG, or WebP (Max 5MB)</p>
            </div>
          </div>
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
