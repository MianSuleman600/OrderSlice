'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';

export type AuditLogEntry = {
  id: string;
  action: string;
  userId: string | null;
  shopId: string | null;
  email: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

export type AuditLogResponse = {
  logs: AuditLogEntry[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export function useAuditLogs(page = 1, limit = 50, action?: string) {
  return useQuery<AuditLogResponse>({
    queryKey: ['audit-logs', page, limit, action],
    queryFn: () => apiGet<AuditLogResponse>('/audit-logs', { page, limit, action }),
    staleTime: 30 * 1000,
  });
}
