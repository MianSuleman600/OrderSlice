// app/layout.tsx
import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { Inter, Sen } from 'next/font/google';
import QueryProvider from '@/src/providers/QueryProvider';
import { CartProvider } from '@/src/providers/CartContext';
import { LocationProvider } from '@/src/providers/LocationContext';
import { AuthModalProvider } from '@/src/providers/AuthModalProvider';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'react-hot-toast';
import SplashScreenGate from '@/src/components/SplashScreenGate';
import { PwaInstallProvider } from '@/src/components/PwaInstall';
import OAuthHashCatcher from '@/src/components/OAuthHashCatcher';
import { NotificationProvider } from '@/src/providers/NotificationProvider';
import { NotificationPermissionPrompt } from '@/src/components/NotificationPermissionPrompt';
import { DataSaverProvider } from '@/src/providers/DataSaverContext';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const sen = Sen({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-display',
});

export const metadata: Metadata = {
  title: {
    default: 'OrderSlice — Order Food Online',
    template: '%s | OrderSlice',
  },
  description: 'Browse menus, place orders, and track delivery from your favorite local pizza & fast-food shops in Pakistan.',
  icons: {
    icon: [
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: 'any' },
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: '192x192' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'OrderSlice',
    statusBarStyle: 'default',
  },
  applicationName: 'OrderSlice',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0F111C' },
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: process.env.NODE_ENV === 'development' ? `
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.getRegistration('/').then(function(reg) {
                  if (!reg || reg.active?.scriptURL !== new URL('/service-worker.js', location.origin).href) return;
                  return reg.update();
                }).catch(console.warn);
              }
            ` : `
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.register('/service-worker.js').then(function(reg) {
                  console.log('SW registered', reg.scope);
                }, function(err) {
                  console.log('SW reg failed', err);
                });
              }
            `,
          }}
        />
      </head>
      <body className={`${inter.variable} ${sen.variable} antialiased safe-top safe-bottom`}>
        <OAuthHashCatcher />
        <QueryProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <DataSaverProvider>
              <SplashScreenGate>
                <PwaInstallProvider>
                  <AuthModalProvider>
                    <CartProvider>
                      <NotificationProvider>
                        <LocationProvider>
                          {children}
                          <NotificationPermissionPrompt />
                        </LocationProvider>
                      </NotificationProvider>
                    </CartProvider>
                  </AuthModalProvider>
                </PwaInstallProvider>
              </SplashScreenGate>
            </DataSaverProvider>
            <Toaster
              position="top-center"
              toastOptions={{
                style: {
                  borderRadius: '14px',
                  fontFamily: 'var(--font-display), sans-serif',
                  fontWeight: 600,
                  fontSize: '13px',
                },
              }}
            />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
