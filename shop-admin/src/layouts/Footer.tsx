"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border/40 bg-card/50 backdrop-blur-sm py-8 mt-auto print:hidden">
      <div className="max-w-screen-2xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
        
        {/* Branding & Copyright */}
        <div className="flex flex-col md:items-start items-center gap-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black tracking-tighter text-foreground uppercase">
              ORDER <span className="text-primary italic">SLICE</span>
            </h2>
            <div className="h-1 w-1 rounded-full bg-muted-foreground/30" />
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
              © {currentYear} 
            </p>
          </div>
          
        </div>

        {/* Status & Links */}
        <div className="flex flex-col md:items-end items-center gap-3">
          <div className="flex items-center gap-6 text-[11px] font-bold uppercase tracking-wider">
            <Link 
              href="/privacy" 
              className="text-muted-foreground hover:text-primary transition-colors decoration-primary underline-offset-4 hover:underline"
            >
              Privacy Policy
            </Link>
            <Link 
              href="/terms" 
              className="text-muted-foreground hover:text-primary transition-colors decoration-primary underline-offset-4 hover:underline"
            >
              Terms of Service
            </Link>
            <Link 
              href="/support" 
              className="text-muted-foreground hover:text-primary transition-colors decoration-primary underline-offset-4 hover:underline"
            >
              Help Desk
            </Link>
          </div>

          
        </div>

      </div>
    </footer>
  );
}