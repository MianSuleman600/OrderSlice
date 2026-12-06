export function logRequestUrl(originalUrl: string): string {
  const queryStart = originalUrl.indexOf("?");
  if (queryStart < 0) return originalUrl;
  const pathname = originalUrl.slice(0, queryStart);
  if (!/^\/api\/v1\/customer\/shops\/?$/.test(pathname)) return originalUrl;
  const params = new URLSearchParams(originalUrl.slice(queryStart + 1));
  return params.has("lat") || params.has("lng") ? pathname : originalUrl;
}
