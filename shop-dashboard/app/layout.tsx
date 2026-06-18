import { ReactNode } from 'react';
import type { Metadata } from 'next';
import QueryProvider from "@/src/providers/QueryProvider";
import { ThemeProvider } from 'next-themes';
import { Toaster } from "react-hot-toast";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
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
    icon: [
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: 'any' },
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: '192x192' },
    ],
    apple: [{ url: '/icons/icon-512.svg', sizes: '512x512', type: 'image/svg+xml' }],
  },
  appleWebApp: {
    capable: true,
    title: 'OS Merchant',
    statusBarStyle: 'black-translucent',
  },
  applicationName: 'OrderSlice Merchant',
  themeColor: [
    { media: '(prefers-color-scheme: dark)',  color: '#1a0a05' },
    { media: '(prefers-color-scheme: light)', color: '#F45925' },
  ],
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
                <SonnerToaster />
              </TooltipProvider>
            </ThemeProvider>
          </ConnectionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
