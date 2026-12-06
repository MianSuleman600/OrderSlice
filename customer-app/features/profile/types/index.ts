// features/profile/types/index.ts

export type { CustomerAddress } from '@/features/orders/types';

export type CreateAddressPayload = {
  zoneId?: string | null;
  label: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
};

export type UpdateAddressPayload = Partial<CreateAddressPayload>;
