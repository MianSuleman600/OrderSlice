// next.config.ts
import { randomUUID } from 'node:crypto';
import type { NextConfig } from 'next';

const pwaBuildId = process.env.NODE_ENV === 'development' ? 'dev' : randomUUID();

const backendOrigin = (process.env.BACKEND_ORIGIN ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/, '');

const nextConfig: NextConfig = {
  output: process.env.VINEXT_BUILD === '1' || process.env.npm_lifecycle_event?.endsWith(':vinext') ? undefined : "standalone",
  generateBuildId: async () => pwaBuildId,
  env: { ORDERSLICE_PWA_BUILD_ID: pwaBuildId },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'ui-avatars.com', pathname: '/api/**' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
      { protocol: 'http', hostname: 'localhost', port: '4000', pathname: '/uploads/**' },
    ],
  },
  async redirects() {
    return [];
  },
  async headers() {
    return [
      {
        source: '/:worker(service-worker|firebase-messaging-sw).js',
        headers: [
          { key: 'Service-Worker-Allowed', value: '/' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin}/api/v1/:path*`,
      },
      ...(process.env.NEXT_PUBLIC_SAME_ORIGIN_API === '1' ? [{
        source: '/socket.io/:path*',
        destination: `${backendOrigin}/socket.io/:path*`,
      }] : []),
    ];
  },
};

export default nextConfig;
