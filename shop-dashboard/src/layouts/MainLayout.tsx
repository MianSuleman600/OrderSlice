// src/layouts/MainLayout.tsx
import React from "react";
import Header from "@/src/layouts/Header";
import Footer from "@/src/layouts/Footer";
import { cn } from "@/lib/utils";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen bg-background font-sans antialiased">
      {/* The Header remains at the top. 
          If you want it sticky, add 'sticky top-0 z-50' in the Header component itself 
      */}
      <Header /> 

      {/* Main Content Area */}
      <main 
        className={cn(
          "flex-1 w-full mx-auto",
          "max-w-screen-2xl px-4 sm:px-6 lg:px-8",
          "py-6 sm:py-8 lg:py-10",
          "animate-in fade-in slide-in-from-bottom-1 duration-500"
        )}
      >
        {/* Content Wrapper 
            This provides a consistent 'stage' for your 
            Promotions, Orders, and Menu grids.
        */}
        <div className="relative h-full w-full">
          {children}
        </div>
      </main>

      <Footer />

      {/* Background Decorative Elements (Optional)
          Adds a very subtle gradient 'glow' to the background 
          to break the flat white/black look.
      */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] rounded-full bg-primary/5 blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[30%] h-[30%] rounded-full bg-primary/3 blur-[100px]" />
      </div>
    </div>
  );
}