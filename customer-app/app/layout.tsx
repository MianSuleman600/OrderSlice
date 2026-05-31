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
import { NotificationProvider } from '@/src/providers/NotificationProvider';
import { NotificationPermissionPrompt } from '@/src/components/NotificationPermissionPrompt';
import GroupOrderBar from '@/features/orders/components/GroupOrderBar';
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
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FF4F18" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="/manifest.json" />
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
                      <GroupOrderBar />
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
