// features/profile/types/index.ts

export type { CustomerAddress } from '@/features/orders/types';

export type CreateAddressPayload = {
  label: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault?: boolean;
  zoneId?: string | null;
  landmark?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  isForSomeoneElse?: boolean;
};

export type UpdateAddressPayload = Partial<CreateAddressPayload>;
