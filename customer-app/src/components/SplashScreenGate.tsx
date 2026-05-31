'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { Pizza } from 'lucide-react';

const SPLASH_STORAGE_KEY = 'orderslice-customer-splash-seen-v3';

export default function SplashScreenGate({ children }: { children: ReactNode }) {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hasSeenSplash = sessionStorage.getItem(SPLASH_STORAGE_KEY) === 'true';
    if (hasSeenSplash) {
      setShowSplash(false);
      return;
    }

    const timer = window.setTimeout(() => {
      sessionStorage.setItem(SPLASH_STORAGE_KEY, 'true');
      setShowSplash(false);
    }, 2500);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <AnimatePresence>
        {showSplash && (
          <motion.div 
            key="splash-screen"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}
            className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-background"
          >
            {/* Background Image with Overlay */}
            <div className="absolute inset-0 z-0">
              <Image 
                alt="Background texture" 
                className="object-cover object-center" 
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDQw7v0fLqctHI5q1BulrGtf-DXewRqGQnYyFA0lkczJjZ8pzxjY6LepnjwP7d9XZuOGJQ01HILjdJVLqXWPCCQ3AfyiX8vT7AJrHpF5sh7pw9UwygYDE5imTuaBZrnmLGJcrtAnt9OFmhQPU0dFRHNJpOCNySdE2scIe_eTpaNVmeG8FHPe7KobBn-UEASnos8u81gm-0CmIQpN8G3aS4qf6vMdbrXdFc1EovmxTEcp-ZUopjm46LzC3PU8mrYTRII5ztl7ZLXaYJa"
                fill
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/60 to-background/30 mix-blend-multiply"></div>
              <div className="absolute inset-0 bg-black/20"></div>
            </div>

            {/* Main Content Canvas */}
            <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-6">
              {/* Glassmorphic Container for Logo */}
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ 
                  type: "spring",
                  stiffness: 260,
                  damping: 20,
                  delay: 0.2
                }}
                className="bg-white/10 backdrop-blur-md border border-white/40 rounded-full w-48 h-48 flex items-center justify-center shadow-lg mb-12"
              >
                <Pizza className="text-white w-24 h-24" strokeWidth={1.5} />
              </motion.div>

              {/* Typography */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.5 }}
                className="text-center space-y-4 max-w-sm w-full"
              >
                <h1 className="font-display text-5xl font-bold text-white drop-shadow-md tracking-tight">
                  Order Slice
                </h1>
                <p className="text-xl text-white/90">
                  Curated local flavors.
                </p>
              </motion.div>

              {/* Loading Indicator Area */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.8 }}
                className="absolute bottom-20 w-full max-w-xs px-6 flex flex-col items-center gap-3"
              >
                <span className="text-sm font-semibold text-white/80 uppercase tracking-widest">
                  Preparing Kitchen
                </span>
                
                <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: "0%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: 2, ease: "easeInOut", repeat: Infinity }}
                    className="h-full bg-white rounded-full origin-left"
                  />
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={showSplash ? 'opacity-0' : 'animate-in fade-in duration-500 delay-300'}>
        {children}
      </div>
    </>
  );
}
