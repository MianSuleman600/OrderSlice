'use client';

import axios, { type AxiosInstance } from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
export const IMAGE_ACCEPT = [...ALLOWED_TYPES, 'image/heic', 'image/heif', '.heic', '.heif'].join(',');
const MAX_ORIGINAL_SIZE = 25 * 1024 * 1024;
const RETRY_DELAYS = [1000, 3000, 7000] as const;
const HEIC_MESSAGE = 'iPhone HEIC photos are not supported. Please choose a JPG or PNG photo.';

export type UploadResult = { assetId?: string; url: string; key: string; width: number; height: number };
export type UploadTransfer = { signal: AbortSignal; onProgress: (percent: number) => void };
export type UploadRequest = (file: File, transfer: UploadTransfer) => Promise<UploadResult>;
type Status = 'idle' | 'compressing' | 'uploading' | 'done' | 'error';

const EMPTY_STATE = {
  status: 'idle' as Status,
  progress: 0,
  previewUrl: null as string | null,
  result: null as UploadResult | null,
  error: null as string | null,
};

export async function postImage<T>(
  client: AxiosInstance,
  path: string,
  file: File,
  transfer?: UploadTransfer,
  options?: { params?: Record<string, string>; fields?: Record<string, string> },
): Promise<T> {
  const body = new FormData();
  body.append('file', file);
  for (const [name, value] of Object.entries(options?.fields ?? {})) body.append(name, value);

  const response = await client.post<T>(path, body, {
    headers: { 'Content-Type': undefined },
    params: options?.params,
    signal: transfer?.signal,
    timeout: 60_000,
    onUploadProgress: ({ loaded, total }) => {
      if (total) transfer?.onProgress(Math.min(100, Math.round((loaded / total) * 100)));
    },
  });
  return response.data;
}

async function convertHeic(file: File, maxSide: number): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(HEIC_MESSAGE);
  }

  const canvas = document.createElement('canvas');
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the photo.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(value => value ? resolve(value) : reject(new Error('Could not prepare the photo.')), 'image/png');
    });
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.png', { type: 'image/png' });
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}

async function prepareFile(file: File, branding: boolean, signal: AbortSignal): Promise<File> {
  if (file.size > MAX_ORIGINAL_SIZE) throw new Error('Choose an image smaller than 25 MB.');

  const mime = file.type.toLowerCase();
  const isHeic = /^image\/hei[cf](?:-sequence)?$/.test(mime) || /\.hei[cf]$/i.test(file.name);
  const maxWidthOrHeight = branding ? 1024 : 2048;
  if (isHeic) {
    file = await convertHeic(file, maxWidthOrHeight);
  } else if (!ALLOWED_TYPES.has(mime)) {
    throw new Error('Choose a JPEG, PNG, WebP, or GIF photo.');
  } else if (mime === 'image/gif') {
    return file;
  }

  if (signal.aborted) throw new DOMException('Upload canceled.', 'AbortError');
  const { default: compress } = await import('browser-image-compression');
  if (signal.aborted) throw new DOMException('Upload canceled.', 'AbortError');

  // Turbopack can emit a relative asset URL. A Blob worker needs an absolute import URL.
  const workerAsset = new URL('browser-image-compression/dist/browser-image-compression.js', import.meta.url);
  return compress(file, {
    maxWidthOrHeight,
    maxSizeMB: 0.8,
    initialQuality: 0.85,
    useWebWorker: true,
    libURL: new URL(workerAsset.href, window.location.href).href,
    fileType: branding ? 'image/png' : 'image/jpeg',
    exifOrientation: undefined,
    signal,
  });
}

function isRetryable(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status !== undefined
    ? status >= 500 && status <= 599
    : ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code ?? '');
}

function errorMessage(error: unknown): string {
  if (axios.isAxiosError<{ error?: { message?: string }; message?: string }>(error)) {
    const body = error.response?.data;
    const message = body?.error?.message ?? body?.message;
    return message || 'Photo upload failed, please try again';
  }
  return error instanceof Error ? error.message : 'Photo upload failed, please try again';
}

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      reject(new DOMException('Upload canceled.', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, delay);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
}

export function useImageUpload({
  folder,
  send,
  onSuccess,
  onError,
}: {
  folder: string;
  send: UploadRequest;
  onSuccess?: (result: UploadResult) => void;
  onError?: (message: string) => void;
}) {
  const [state, setState] = useState(EMPTY_STATE);
  const active = useRef<AbortController | null>(null);
  const latestRequestId = useRef(0);
  const lastFile = useRef<File | null>(null);
  const preview = useRef<string | null>(null);

  const clearPreview = useCallback(() => {
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = null;
  }, []);

  const stop = useCallback(() => {
    latestRequestId.current += 1;
    active.current?.abort();
    active.current = null;
    lastFile.current = null;
    clearPreview();
  }, [clearPreview]);

  useEffect(() => stop, [stop]);

  const reset = useCallback(() => {
    stop();
    setState(EMPTY_STATE);
  }, [stop]);

  async function upload(file: File): Promise<void> {
    stop();
    const requestId = latestRequestId.current;
    const controller = new AbortController();
    active.current = controller;
    lastFile.current = file;
    const { signal } = controller;
    const isCurrent = () => latestRequestId.current === requestId && !signal.aborted;
    setState({ ...EMPTY_STATE, status: 'compressing' });

    try {
      const processed = await prepareFile(file, folder === 'shop-branding', signal);
      if (!isCurrent()) return;
      const previewUrl = URL.createObjectURL(processed);
      preview.current = previewUrl;
      setState({ ...EMPTY_STATE, status: 'uploading', previewUrl });

      let attempt = 0;
      while (isCurrent()) {
        const attemptNumber = attempt;
        try {
          const result = await send(processed, {
            signal,
            onProgress: (progress) => {
              if (isCurrent() && attemptNumber === attempt) {
                setState(current => current.status === 'uploading' ? { ...current, progress } : current);
              }
            },
          });
          if (!isCurrent()) return;
          if (!result.url) throw new Error('The server did not return an image URL.');
          onSuccess?.(result);
          clearPreview();
          lastFile.current = null;
          setState({ ...EMPTY_STATE, status: 'done', progress: 100, result });
          return;
        } catch (error) {
          if (!isCurrent()) return;
          const delay = RETRY_DELAYS[attempt];
          if (delay === undefined || !isRetryable(error)) throw error;
          attempt += 1;
          setState(current => ({ ...current, progress: 0 }));
          await waitForRetry(delay, signal);
        }
      }
    } catch (error) {
      if (!isCurrent()) return;
      const message = errorMessage(error);
      clearPreview();
      setState({ ...EMPTY_STATE, status: 'error', error: message });
      onError?.(message);
    } finally {
      if (isCurrent()) active.current = null;
    }
  }

  const retry = () => lastFile.current ? upload(lastFile.current) : Promise.resolve();

  return { ...state, upload, cancel: reset, retry, reset };
}

export type ImageUploadState = ReturnType<typeof useImageUpload>;

export function isImageUploadBusy(status: Status): boolean {
  return status === 'compressing' || status === 'uploading';
}

export function uploadLabel(progress: number): string {
  return `Uploading photo… ${progress}%`;
}
