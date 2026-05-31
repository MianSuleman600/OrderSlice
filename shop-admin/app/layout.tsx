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
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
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
