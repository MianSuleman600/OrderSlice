// features/profile/hooks/useAddresses.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { addressApi } from '../api/addressApi';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import type { CreateAddressPayload, UpdateAddressPayload } from '../types';

export function useAddresses(enabled = true) {
  const { user } = useCustomer();
  return useQuery({
    queryKey: ['customer-addresses', user?.id],
    queryFn: addressApi.list,
    enabled: enabled && Boolean(user),
    staleTime: 1000 * 60 * 5,
  });
}

export function useCreateAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateAddressPayload) => addressApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-addresses'] });
      toast.success('Address saved.');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to save address.');
    },
  });
}

export function useUpdateAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAddressPayload }) =>
      addressApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-addresses'] });
      toast.success('Address updated.');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update address.');
    },
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => addressApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-addresses'] });
      toast.success('Address removed.');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to remove address.');
    },
  });
}
