'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { decode } from 'blurhash';

export type ImageData = {
  assetId?: string;
  src: string | null;
  srcSet: string | null;
  width: number | null;
  height: number | null;
  blurhash: string | null;
  fallback: string | null;
};

type ImageInput = ImageData | string | null | undefined;
type NetworkConnection = EventTarget & { saveData?: boolean; effectiveType?: string };

const placeholders = {
  item: '/placeholders/food.svg',
  shop: '/placeholders/shop.svg',
  avatar: '/placeholders/avatar.svg',
};

type Props = {
  image?: ImageInput;
  alternate?: ImageInput;
  alt: string;
  sizes: string;
  aspectRatio?: string;
  priority?: boolean;
  fallback?: keyof typeof placeholders;
  fallbackLabel?: string;
  fill?: boolean;
  className?: string;
  imageClassName?: string;
};

function connection() {
  return (navigator as Navigator & { connection?: NetworkConnection }).connection;
}

function watchConnection(callback: () => void) {
  const network = connection();
  network?.addEventListener('change', callback);
  return () => network?.removeEventListener('change', callback);
}

function dataSaver() {
  const network = connection();
  return !!network?.saveData || ['2g', 'slow-2g', '3g'].includes(network?.effectiveType ?? '');
}

function serverConnection() { return null; }

function getImage(input: ImageInput) {
  return typeof input === 'string' ? { src: input, srcSet: null, fallback: null, width: null, height: null, blurhash: null } : input;
}

export function AppImage({ image, alternate, ...props }: Props) {
  const primary = getImage(image);
  const secondary = getImage(alternate);
  const first = primary?.src ? primary : secondary;
  const next = primary?.src && secondary?.src !== primary.src ? secondary : null;
  return <Picture key={JSON.stringify([first?.src, first?.srcSet, first?.fallback, next?.src, next?.srcSet])} {...props} image={first} alternate={next} />;
}

function Picture({
  image, alternate, alt, sizes, aspectRatio, priority = false, fallback = 'item', fallbackLabel,
  fill = false, className, imageClassName,
}: Omit<Props, 'image' | 'alternate'> & { image: ReturnType<typeof getImage>; alternate: ReturnType<typeof getImage> }) {
  const [attempt, setAttempt] = useState(0);
  const picture = useRef<HTMLPictureElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const saver = useSyncExternalStore(watchConnection, dataSaver, serverConnection);
  const current = attempt === 0 ? image : attempt === 1 ? alternate : null;
  const hash = current?.blurhash;
  const placeholder = placeholders[fallback];
  const isPlaceholder = !current?.src;
  const failed = attempt === 3;
  const srcSet = current?.srcSet ?? undefined;
  // Managed variants use CORS so the worker can cache them. Legacy external URLs retain their original loading mode.
  const crossOrigin = srcSet ? ('anonymous' as const) : undefined;
  const smallest = !priority && saver ? srcSet?.split(',')[0]?.trim() : undefined;
  const effectiveSizes = smallest ? (smallest.match(/\s(\d+)w$/)?.[1] ?? '160') + 'px' : sizes;
  // Wait for the connection snapshot before starting a non-priority responsive request.
  const waiting = !!srcSet && !priority && saver === null;
  const src = waiting ? undefined : current?.fallback ?? current?.src ?? placeholder;

  useEffect(() => {
    const frame = picture.current;
    if (!hash || !frame || !img.current) return;
    if (img.current.complete && img.current.naturalWidth > 0) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 24;
      canvas.height = 16;
      const context = canvas.getContext('2d');
      if (!context) return;
      context.putImageData(new ImageData(new Uint8ClampedArray(decode(hash, 24, 16)), 24, 16), 0, 0);
      frame.style.backgroundImage = "url(" + canvas.toDataURL() + ")";
      return () => { frame.style.removeProperty("background-image"); };
    } catch {
      // An invalid placeholder should leave the image's neutral background visible.
    }
  }, [hash, attempt]);

  return (
    <picture
      ref={picture}
      className={className}
      style={{
        display: 'block',
        position: fill ? 'absolute' : 'relative',
        inset: fill ? 0 : undefined,
        width: '100%',
        aspectRatio: fill ? undefined : aspectRatio ?? (image?.width && image.height ? image.width + '/' + image.height : '1/1'),
        backgroundPosition: 'center',
        backgroundSize: 'cover',
      }}
    >
      {!waiting && srcSet && <source key={"source-" + attempt} type="image/webp" {...{ crossOrigin }} srcSet={smallest ?? srcSet} sizes={effectiveSizes} />}
      {/* The media service already creates the variants selected by this picture. */}
      <img
        key={attempt}
        ref={img}
        crossOrigin={crossOrigin}
        src={failed ? undefined : src}
        alt={alt}
        width={current?.width ?? undefined}
        height={current?.height ?? undefined}
        loading={priority ? undefined : 'lazy'}
        decoding={priority ? undefined : 'async'}
        fetchPriority={priority ? 'high' : undefined}
        className={imageClassName}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', visibility: failed ? 'hidden' : undefined }}
        onLoad={event => {
          if (event.currentTarget === img.current) picture.current?.style.removeProperty("background-image");
        }}
        onError={event => {
          if (waiting || failed || event.currentTarget !== img.current) return;
          // Removing the source can make the browser request the old JPEG before React replaces the image.
          if (srcSet) event.currentTarget.removeAttribute("src");
          setAttempt(value => value !== attempt ? value : isPlaceholder ? 3 : value === 0 && alternate?.src ? 1 : 2);
        }}
      />
      {isPlaceholder && fallbackLabel && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-2 px-2 text-center text-sm font-medium text-muted-foreground">
          {fallbackLabel}
        </span>
      )}
    </picture>
  );
}
