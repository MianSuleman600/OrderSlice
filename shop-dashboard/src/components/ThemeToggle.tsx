"use client";

import { useTheme } from 'next-themes';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSun, FiMoon } from 'react-icons/fi';
import { cn } from '@/lib/utils';
import { useIsMounted } from '@/src/hooks/useIsMounted';

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useIsMounted();

  if (!mounted) {
    return <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-full border border-border/40 bg-card/40" />;
  }

  const isDark = theme === 'dark';

  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={cn(
        "group relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full sm:h-11 sm:w-11",
        "bg-card/80 backdrop-blur-md border border-border/40",
        "transition-all duration-500 select-none outline-none",
        "hover:border-primary/40 hover:shadow-[0_0_20px_rgba(var(--color-primary),0.15)]",
        "focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
      )}
      aria-label="Toggle theme"
    >
      {/* Dynamic Background Glow */}
      <div className={cn(
        "absolute inset-0 transition-opacity duration-500 group-hover:opacity-100 opacity-0",
        isDark ? "bg-primary/10" : "bg-primary/5"
      )} />

      <AnimatePresence mode="wait">
        <motion.div
          key={theme}
          initial={{ y: 10, opacity: 0, scale: 0.5 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -10, opacity: 0, scale: 0.5 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="relative z-10"
        >
          {isDark ? (
            <FiMoon className="h-5 w-5 text-slate-100 drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]" />
          ) : (
            <FiSun className="h-5 w-5 text-primary group-hover:rotate-45 transition-transform duration-500" />
          )}
        </motion.div>
      </AnimatePresence>
    </button>
  );
}
