'use client';

import Image from 'next/image';
import { useRef, type ChangeEvent, type DragEvent } from 'react';
import { IMAGE_ACCEPT, isImageUploadBusy, uploadLabel, type ImageUploadState } from './useImageUpload';

export function takePhoto(event: ChangeEvent<HTMLInputElement>): File | undefined {
  const file = event.target.files?.[0];
  event.target.value = '';
  return file;
}

export function UploadFeedback({ state, disabled }: { state: ImageUploadState; disabled?: boolean }) {
  if (isImageUploadBusy(state.status)) {
    return (
      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span role="status">{state.status === 'compressing' ? 'Preparing photo…' : uploadLabel(state.progress)}</span>
          <button type="button" onClick={state.cancel} className="rounded border px-2 py-1 text-xs">Cancel upload</button>
        </div>
        {state.status === 'uploading' && (
          <progress aria-label="Photo upload progress" max={100} value={state.progress} className="block h-2 w-full accent-current" />
        )}
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="flex items-center justify-between gap-2 text-sm">
        <span role="alert" className="text-red-600">{state.error}</span>
        <button type="button" disabled={disabled} onClick={() => void state.retry()} className="rounded border px-2 py-1 text-xs">Retry</button>
      </div>
    );
  }

  return null;
}

export function ImageUploader({
  state,
  value,
  onRemove,
  alt = 'Uploaded image preview',
  disabled = false,
  previewClassName = 'h-48',
}: {
  state: ImageUploadState;
  value?: string;
  onRemove: () => void;
  alt?: string;
  disabled?: boolean;
  previewClassName?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const source = state.previewUrl ?? value;
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (disabled) return;
    const file = event.dataTransfer.files[0];
    if (file) void state.upload(file);
  };

  return (
    <div className="space-y-3 rounded-xl border border-dashed p-3" onDragOver={event => event.preventDefault()} onDrop={handleDrop}>
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        aria-label="Choose photo"
        disabled={disabled}
        onChange={event => {
          const file = takePhoto(event);
          if (file) void state.upload(file);
        }}
      />
      {source && (
        <div className={`relative w-full overflow-hidden rounded-lg ${previewClassName}`}>
          <Image src={source} alt={alt} fill sizes="(max-width: 640px) 100vw, 640px" unoptimized className="object-cover" />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={disabled} className="rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50">
          {source ? 'Replace photo' : 'Choose photo'}
        </button>
        {value && !isImageUploadBusy(state.status) && (
          <button type="button" disabled={disabled} onClick={() => { state.reset(); onRemove(); }} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">
            Remove
          </button>
        )}
      </div>
      <UploadFeedback state={state} disabled={disabled} />
    </div>
  );
}
