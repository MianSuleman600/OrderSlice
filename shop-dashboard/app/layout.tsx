import { ReactNode } from 'react';
import type { Metadata } from 'next';
import QueryProvider from "@/src/providers/QueryProvider";
import { ThemeProvider } from 'next-themes';
import { Toaster } from "react-hot-toast";
import { ConnectionProvider, ConnectionBanner } from '@/src/hooks/useConnectionStatus';
import { TooltipProvider } from '@/components/ui/tooltip';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'OrderSlice — Shop Dashboard',
    template: '%s | OrderSlice',
  },
  description: 'Real-time dashboard for managing orders, menu, inventory, and analytics for your pizza shop.',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <QueryProvider>
          <ConnectionProvider>
            <ThemeProvider 
              attribute="class" 
              defaultTheme="system" 
              enableSystem
              disableTransitionOnChange
            >
              <TooltipProvider>
                <ConnectionBanner />
                {children}
                <Toaster position="top-center" />
              </TooltipProvider>
            </ThemeProvider>
          </ConnectionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
