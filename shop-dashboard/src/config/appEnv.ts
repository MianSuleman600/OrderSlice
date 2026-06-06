const trimmedApiUrl = (process.env.NEXT_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

export const appEnv = {
  apiBasePath: '/api/v1',
  apiOrigin: trimmedApiUrl.replace(/\/api\/v1$/, ''),
  backendOrigin: (process.env.BACKEND_ORIGIN ?? '').trim().replace(/\/+$/, ''),
  frontendUrl: (process.env.NEXT_PUBLIC_FRONTEND_URL ?? '').trim().replace(/\/+$/, '') || undefined,
} as const;
