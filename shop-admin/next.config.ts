// next.config.ts

import type { NextConfig } from 'next';

const canonicalHost = process.env.NEXT_PUBLIC_CANONICAL_HOST?.trim();
const extraProductionHosts = (process.env.NEXT_PUBLIC_PRODUCTION_HOST_ALIASES ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)
  .filter((value) => value !== canonicalHost);

// Where API requests are proxied. Prefer the explicit env var; otherwise fall
// back to the production backend in prod (so a missing env var doesn't 404 the
// whole admin panel) and localhost in dev.
const defaultBackendOrigin =
  process.env.NODE_ENV === 'production'
    ? 'https://orderslice-production.up.railway.app'
    : 'http://localhost:4000';

const backendOrigin = (process.env.BACKEND_ORIGIN ?? process.env.NEXT_PUBLIC_API_URL ?? defaultBackendOrigin)
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/, '');

const nextConfig: NextConfig = {
  output: process.env.VINEXT_BUILD === '1' || process.env.npm_lifecycle_event?.endsWith(':vinext') ? undefined : "standalone",
  serverExternalPackages: [],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ui-avatars.com',
        pathname: '/api/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3001',
        pathname: '/uploads/**',
      },
      {
        protocol: 'https',
        hostname: 'api.orderslice.com',
        pathname: '/uploads/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
    qualities: [68, 75],
  },
  async redirects() {
    if (!canonicalHost || extraProductionHosts.length === 0) {
      return [];
    }

    return extraProductionHosts.map((host) => ({
      source: '/:path*',
      has: [{ type: 'host', value: host }],
      destination: `https://${canonicalHost}/:path*`,
      permanent: true,
    }));
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
