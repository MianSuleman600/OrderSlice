'use client';

import { ReactNode, useState } from 'react';
import DashboardSidebar from '@/src/features/home/components/DashboardSidebar';
import DashboardHeader from '@/src/layouts/Header';
import Footer from '@/src/layouts/Footer';
import { MobileNav, MobileNavSpacer } from '@/src/components/MobileNav';
import { ChevronRight, X } from 'lucide-react';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-background">
      {/* Skip-to-content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-xl focus:font-bold focus:text-sm"
      >
        Skip to main content
      </a>

      {/* Main Layout Row */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Desktop Sidebar - Fixed width, independent scroll */}
        <aside
          className={`
            hidden lg:flex lg:flex-col lg:w-64 xl:w-72
            bg-card border-r border-border shrink-0
          `}
        >
          <div className="flex-1 overflow-y-auto">
            <DashboardSidebar />
          </div>
        </aside>

        {/* Mobile Sidebar - Slide-in drawer */}
        <aside
          className={`
            lg:hidden fixed inset-y-0 left-0 z-50 w-72 sm:w-80
            bg-card border-r border-border shadow-2xl
            transform transition-transform duration-300 ease-in-out
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          <div className="sticky top-0 z-10 flex justify-end p-3 border-b border-border bg-card/95 backdrop-blur">
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-full hover:bg-muted"
              aria-label="Close sidebar"
            >
              <X size={20} />
            </button>
          </div>
          <div className="h-[calc(100vh-3.5rem)] overflow-y-auto">
            <DashboardSidebar />
          </div>
        </aside>

        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content Area - Full remaining width */}
        <main id="main-content" className="flex-1 flex flex-col min-w-0 overflow-hidden" aria-label="Dashboard content">
          {/* Header - Sticky top */}
          <div className="shrink-0">
            <DashboardHeader />
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto">
            <div className="p-4 sm:p-6">
              {children}
            </div>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <MobileNav />
      <MobileNavSpacer />
      <Footer />
    </div>
  );
}