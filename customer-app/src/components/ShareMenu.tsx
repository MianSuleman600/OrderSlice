'use client';

import { useState } from 'react';
import { Share2, Link, Check, MessageCircle, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

interface ShareMenuProps {
  shopSlug: string;
  shopName: string;
}

export default function ShareMenu({ shopSlug, shopName }: ShareMenuProps) {
  const [copied, setCopied] = useState(false);
  
  const menuUrl = `${window.location.origin}/shop/${shopSlug}`;
  const shareText = `Check out ${shopName} on OrderSlice!`;

  const shareLinks = [
    {
      name: 'WhatsApp',
      icon: MessageCircle,
      color: '#25D366',
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${menuUrl}`)}`,
    },
    {
      name: 'Facebook',
      icon: 'facebook',
      color: '#1877F2',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(menuUrl)}&quote=${encodeURIComponent(shareText)}`,
    },
    {
      name: 'Twitter',
      icon: MessageSquare,
      color: '#1DA1F2',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${shareText} ${menuUrl}`)}`,
    },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(menuUrl);
      setCopied(true);
      toast.success('Link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: shopName,
          text: shareText,
          url: menuUrl,
        });
      } catch {}
    } else {
      copyLink();
    }
  };

  return (
    <div className="flex items-center gap-2">
      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
        <button
          type="button"
          onClick={handleNativeShare}
          className="flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-50"
        >
          <Share2 size={14} />
          Share
        </button>
      )}

      <div className="flex items-center gap-1">
        {shareLinks.map((link) => {
          const Icon = link.icon;
          return (
            <a
              key={link.name}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-neutral-100"
              style={{ color: link.color }}
              aria-label={`Share on ${link.name}`}
            >
              {Icon === 'facebook' ? <span className="text-[16px] font-bold" style={{ lineHeight: 1 }}>f</span> : <Icon size={16} />}
            </a>
          );
        })}
        
        <button
          type="button"
          onClick={copyLink}
          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-600"
          aria-label="Copy link"
        >
          {copied ? <Check size={14} className="text-green-500" /> : <Link size={14} />}
        </button>
      </div>
    </div>
  );
}
