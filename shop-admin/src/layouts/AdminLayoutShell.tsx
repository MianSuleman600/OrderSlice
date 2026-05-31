'use client';

import { ReactNode, useState } from 'react';
import AdminSidebar from '@/components/AdminSidebar';
import AdminHeader from '@/layouts/AdminHeader';
import Footer from '@/layouts/Footer';
import { ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function AdminLayoutShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Main row: sidebar + content area */}
      <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
        
        {/* DESKTOP SIDEBAR */}
        <aside
          className="
            hidden lg:flex lg:flex-col lg:static lg:inset-auto lg:w-72 lg:flex-shrink-0
            bg-card border-r border-border print:hidden
          "
        >
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto scrollbar-thin">
              <AdminSidebar />
            </div>
          </div>
        </aside>

        {/* MOBILE SIDEBAR */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 w-[85vw] max-w-80 border-r border-border bg-card/98 shadow-2xl backdrop-blur-xl transition-transform duration-300 ease-in-out print:hidden lg:hidden',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="lg:hidden sticky top-0 z-10 bg-card/95 backdrop-blur-lg p-4 flex justify-end border-b border-border">
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-full hover:bg-muted/40 transition-colors"
              aria-label="Close sidebar"
            >
              <X size={24} />
            </button>
          </div>
          <div className="h-[calc(100vh-4rem)] overflow-y-auto scrollbar-thin">
            <AdminSidebar />
          </div>
        </aside>

        {/* MOBILE BACKDROP */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-30 lg:hidden print:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* MOBILE SIDEBAR TRIGGER */}
        <button
          className={cn(
            'fixed left-0 top-1/2 z-50 -translate-y-1/2 rounded-r-xl border-r border-border bg-card/80 p-2.5 pl-1.5 text-muted-foreground shadow-lg backdrop-blur-md transition-all duration-200 hover:text-foreground hover:shadow-xl print:hidden lg:hidden',
            sidebarOpen ? 'pointer-events-none opacity-0' : 'opacity-80 hover:opacity-100'
          )}
          onClick={() => setSidebarOpen(true)}
          aria-label="Open sidebar"
        >
          <ChevronRight size={24} strokeWidth={2.5} />
        </button>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col min-w-0 bg-background">
          <div className="print:hidden">
            <AdminHeader />
          </div>
          
          <main className="flex-1 overflow-y-auto print:overflow-visible">
            <div className="mx-auto w-full max-w-[1600px] p-3 sm:p-6 lg:p-8 print:max-w-none print:p-0">
              {children}
            </div>
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}
