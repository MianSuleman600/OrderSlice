export const GOOGLE_RETURN_PATH_KEY = 'orderslice-google-return-path';

export function loginReturnPath(value: string | null, origin: string): string {
  if (!value?.startsWith('/') || value.startsWith('//')) return '/';
  try {
    const url = new URL(value, origin);
    if (url.origin === origin && !url.pathname.startsWith('//')) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    // Malformed return URLs fall back to the home page.
  }
  return '/';
}
