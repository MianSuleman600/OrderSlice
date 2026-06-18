// app/layout.tsx
import { ReactNode } from 'react';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import QueryProvider from '@/src/providers/QueryProvider';
import { CartProvider } from '@/src/providers/CartContext';
import { LocationProvider } from '@/src/providers/LocationContext';
import { AuthModalProvider } from '@/src/providers/AuthModalProvider';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'react-hot-toast';
import SplashScreenGate from '@/src/components/SplashScreenGate';
import OAuthHashCatcher from '@/src/components/OAuthHashCatcher';
import { NotificationProvider } from '@/src/providers/NotificationProvider';
import { NotificationPermissionPrompt } from '@/src/components/NotificationPermissionPrompt';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-display',
});

export const metadata = {
  title: {
    default: 'OrderSlice — Order Food Online',
    template: '%s | OrderSlice',
  },
  description: 'Browse menus, place orders, and track delivery from your favorite local pizza shops in Pakistan.',
  icons: {
    icon: [
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: 'any' },
      { url: '/icons/icon-192.svg', type: 'image/svg+xml', sizes: '192x192' },
    ],
    apple: [{ url: '/icons/icon-512.svg', sizes: '512x512', type: 'image/svg+xml' }],
  },
  appleWebApp: {
    capable: true,
    title: 'OrderSlice',
    statusBarStyle: 'black-translucent',
  },
  applicationName: 'OrderSlice',
  themeColor: [
    { media: '(prefers-color-scheme: dark)',  color: '#1a0a05' },
    { media: '(prefers-color-scheme: light)', color: '#F45925' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#F45925" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/service-worker.js').then(function(reg) {
                    console.log('SW registered', reg.scope);
                  }, function(err) {
                    console.log('SW reg failed', err);
                  });
                  navigator.serviceWorker.register('/firebase-messaging-sw.js').then(function(reg) {
                    console.log('FCM SW registered', reg.scope);
                  }, function(err) {
                    console.log('FCM SW reg failed', err);
                  });
                });
              }
            `,
          }}
        />
      </head>
      <body className={`${inter.variable} ${plusJakartaSans.variable} antialiased safe-top safe-bottom`}>
        <OAuthHashCatcher />
        <QueryProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <SplashScreenGate>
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
            </SplashScreenGate>
            <Toaster position="top-center" />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
