// middleware.ts
// Server-side route protection: checks for customer auth cookie before rendering protected pages.
//
// Protected routes: /cart, /orders/*, /profile, /stash
// If the customer_access_token cookie is missing, the user is redirected to /login?next=...

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED_ROUTES = [
  '/cart',
  '/orders',
  '/profile',
  '/stash',
];

const AUTH_ROUTES = [
  '/login',
  '/register',
  '/verify',
  '/forgot-password',
  '/reset-password',
];

const COOKIE_NAME = 'customer_access_token';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow static assets, API routes, and auth pages
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/images') ||
    pathname === '/'
  ) {
    return NextResponse.next();
  }

  // Allow auth routes (login, register, etc.) without cookie
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  if (isAuthRoute) {
    return NextResponse.next();
  }

  // Check if the current path matches a protected route
  const isProtected = PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (isProtected) {
    const token = request.cookies.get(COOKIE_NAME)?.value;

    if (!token) {
      // The cart still renders through RequireAuth after a failed Google attempt.
      if (pathname === '/cart' && request.nextUrl.searchParams.get('signin') === 'google-failed') {
        return NextResponse.next();
      }
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
