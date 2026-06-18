import { ReactNode } from 'react';
import type { Metadata } from 'next';
import QueryProvider from "@/providers/QueryProvider";
import AdminAuthGate from '@/components/admin/AdminAuthGate';
import { ThemeProvider } from 'next-themes';
import { Toaster } from "react-hot-toast";
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'OrderSlice — Admin Panel',
    template: '%s | OrderSlice',
  },
  description: 'Admin dashboard for monitoring shops, revenue, payouts, and platform-wide analytics.',
  icons: {
    icon: [
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: 'any' },
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: '192x192' },
    ],
    apple: [{ url: '/icons/icon-512.svg', sizes: '512x512', type: 'image/svg+xml' }],
  },
  appleWebApp: {
    capable: true,
    title: 'OS Admin',
    statusBarStyle: 'black-translucent',
  },
  applicationName: 'OrderSlice Admin',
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
          <ThemeProvider 
            attribute="class" 
            defaultTheme="system" 
            enableSystem
            disableTransitionOnChange
          >
            <AdminAuthGate>
              {children}
            </AdminAuthGate>
            <Toaster position="top-center" />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
