// src/components/Providers.tsx    (or src/app/Providers.tsx – your choice)
'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
// Optional: import { ReactQueryDevtools } from '@tanstack/react-query-devtools'

export default function Providers({ children }: { children: React.ReactNode }) {
  // Create fresh QueryClient per render tree (important for SSR safety)
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60,     // 1 min – adjust to your needs
            gcTime: 1000 * 60 * 10,   // 10 min
            retry: false,             // or 1–2 if you prefer
            // refetchOnWindowFocus: false, // common in dashboards
          },
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* <ReactQueryDevtools initialIsOpen={false} /> */}
    </QueryClientProvider>
  )
}