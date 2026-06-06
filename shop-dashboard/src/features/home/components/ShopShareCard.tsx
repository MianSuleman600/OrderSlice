'use client';

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, QrCode, X, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { appEnv } from '@/src/config/appEnv';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useShopProfile } from '@/src/features/shop/hooks/useShopProfile';

export default function ShopShareCard() {
  const { shop } = useShop();
  const { profile, isLoading } = useShopProfile(shop?.id);
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const slug = profile?.slug;

  const customerOrigin = useMemo(() => {
    if (appEnv.frontendUrl) return appEnv.frontendUrl.replace(/\/+$/, '');
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      if (origin.includes('localhost:3001')) return 'http://localhost:3000';
      if (origin.includes('localhost:3002')) return 'http://localhost:3000';
    }
    return 'http://localhost:3000';
  }, []);

  const shopUrl = slug ? `${customerOrigin}/shop/${slug}` : null;
  const shareText = shop ? `Check out ${shop.name} on OrderSlice!` : 'Order now on OrderSlice!';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (qrRef.current && !qrRef.current.contains(e.target as Node)) {
        setQrOpen(false);
      }
    };
    if (qrOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [qrOpen]);

  const copyLink = async () => {
    if (!shopUrl) return;
    try {
      await navigator.clipboard.writeText(shopUrl);
      setCopied(true);
      toast.success('Link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const handleNativeShare = async () => {
    if (!shopUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: shop?.name || 'My Shop', text: shareText, url: shopUrl });
      } catch {}
    } else {
      copyLink();
    }
  };

  const qrCodeUrl = shopUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(shopUrl)}`
    : null;

  const downloadQrCode = useCallback(async () => {
    if (!qrCodeUrl) return;
    setDownloading(true);
    try {
      const response = await fetch(qrCodeUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${slug}-qr-code.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      toast.success('QR code downloaded!');
    } catch {
      window.open(qrCodeUrl, '_blank');
      toast.success('QR code opened in new tab — right-click to save');
    } finally {
      setDownloading(false);
    }
  }, [qrCodeUrl, slug]);

  const whatsappUrl = shopUrl
    ? `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shopUrl}`)}`
    : null;

  if (isLoading) {
    return <div className="h-8 w-48 rounded-lg bg-muted animate-pulse" />;
  }

  if (!slug) return null;

  return (
    <div className="flex items-center gap-1.5">
      <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 max-w-[200px]">
        <span className="text-[11px] text-muted-foreground truncate">{shopUrl}</span>
        <button
          type="button"
          onClick={copyLink}
          className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground transition"
          aria-label={copied ? 'Copied' : 'Copy link'}
        >
          {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
        </button>
      </div>

      <button
        type="button"
        onClick={copyLink}
        className="sm:hidden inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground transition"
      >
        {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
        {copied ? 'Copied' : 'Copy'}
      </button>

      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
        <button
          type="button"
          onClick={handleNativeShare}
          className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground transition"
        >
          <ExternalLink className="h-3 w-3" />
          <span className="hidden sm:inline">Share</span>
        </button>
      )}

      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white bg-[#25D366] hover:brightness-110 transition"
          aria-label="Share on WhatsApp"
        >
          <MessageCircle className="h-3 w-3" />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
      )}

      <div className="relative" ref={qrRef}>
        <button
          type="button"
          onClick={() => setQrOpen(!qrOpen)}
          className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground transition"
          aria-label="Show QR code"
        >
          <QrCode className="h-3 w-3" />
          <span className="hidden sm:inline">QR</span>
        </button>

        <AnimatePresence>
          {qrOpen && qrCodeUrl && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="absolute right-0 top-full mt-2 z-50"
            >
              <div className="rounded-xl border border-border bg-card p-3 shadow-xl w-52">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                    QR Code
                  </span>
                  <button
                    type="button"
                    onClick={() => setQrOpen(false)}
                    className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="rounded-lg border border-border bg-white p-2 flex justify-center">
                  <img src={qrCodeUrl} alt="QR Code" className="h-36 w-36" width={144} height={144} />
                </div>
                <p className="mt-2 text-[10px] text-muted-foreground text-center truncate max-w-[180px]">
                  {shopUrl}
                </p>
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={downloadQrCode}
                    disabled={downloading}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[10px] font-bold text-primary-foreground hover:brightness-110 transition disabled:opacity-60"
                  >
                    <Download className="h-3 w-3" />
                    {downloading ? '...' : 'Download'}
                  </button>
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-[10px] font-bold text-white hover:brightness-110 transition"
                    >
                      <MessageCircle className="h-3 w-3" />
                      Share
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
