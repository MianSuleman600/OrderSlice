'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { tablesService } from '../services/tablesService';
import type { TableFormData, BulkTableInput } from '../types';

const STALE_TIME = 15 * 1000;

export interface UseTablesOptions {
  status?: string;
  section?: string;
  page?: number;
  limit?: number;
}

export function useTables(options?: UseTablesOptions) {
  const queryClient = useQueryClient();
  const queryKey = ['tables', options];

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey,
    queryFn: () => tablesService.listTables(options),
    staleTime: STALE_TIME,
  });

  const stats = {
    total: data?.total ?? 0,
    available: data?.tables.filter((t) => t.status === 'available').length ?? 0,
    occupied: data?.tables.filter((t) => t.status === 'occupied').length ?? 0,
    reserved: data?.tables.filter((t) => t.status === 'reserved').length ?? 0,
    maintenance: data?.tables.filter((t) => t.status === 'maintenance').length ?? 0,
  };

  const createMutation = useMutation({
    mutationFn: (payload: TableFormData) => tablesService.createTable(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Table added');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const bulkCreateMutation = useMutation({
    mutationFn: (payload: BulkTableInput) => tablesService.bulkCreateTables(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success(`${data.length} tables added`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ tableId, data }: { tableId: string; data: Partial<TableFormData & { isActive: boolean }> }) =>
      tablesService.updateTable(tableId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Table updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({ tableId, status }: { tableId: string; status: string }) =>
      tablesService.updateTableStatus(tableId, status),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success(`Table ${variables.status}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (tableId: string) => tablesService.deleteTable(tableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Table removed');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return {
    tables: data?.tables ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    limit: data?.limit ?? 50,
    isLoading,
    isError,
    error: error?.message,
    stats,
    refetch,
    createTable: createMutation.mutate,
    isCreating: createMutation.isPending,
    bulkCreateTables: bulkCreateMutation.mutate,
    isBulkCreating: bulkCreateMutation.isPending,
    updateTable: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
    updateStatus: statusMutation.mutate,
    isUpdatingStatus: statusMutation.isPending,
    deleteTable: deleteMutation.mutate,
    isDeleting: deleteMutation.isPending,
  };
}
