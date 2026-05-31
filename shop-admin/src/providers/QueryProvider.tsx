"use client";

import { QueryClient, QueryClientProvider, QueryCache, MutationCache, keepPreviousData } from "@tanstack/react-query";
import { ReactNode, useState } from "react";
import toast from "react-hot-toast";
import { extractApiError } from "@/lib/api";

export default function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error, query) => {
            // Only show toast for queries that have already been rendered
            // (avoids showing error toasts for background refetches that haven't been displayed yet)
            if (query.state.data !== undefined) {
              toast.error(extractApiError(error));
            }
          },
        }),
        mutationCache: new MutationCache({
          onError: (error, _variables, _context, mutation) => {
            // Only show toast for mutations that don't have their own onError handler
            if (!mutation.options.onError) {
              toast.error(extractApiError(error));
            }
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            gcTime: 10 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
            placeholderData: keepPreviousData,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}