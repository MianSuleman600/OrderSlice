
export const dynamic = 'force-dynamic';

export function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const mediaBase = process.env.MEDIA_PUBLIC_BASE_URL?.trim() ||
    (supabaseUrl ? supabaseUrl.replace(/\/+$/, '') + '/storage/v1/object/public/shop-images' : '');
  const config = {
    buildId: process.env.ORDERSLICE_PWA_BUILD_ID ?? 'dev',
    development: process.env.NODE_ENV === 'development',
    mediaBase,
    firebase: {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    },
  };

  return new Response('self.ORDER_SLICE_PWA = ' + JSON.stringify(config) + ';\n', {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
