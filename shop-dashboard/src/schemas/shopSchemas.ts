// src/features/shops/schemas/shopSchemas.ts
export interface PizzaShop {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  logoUrl?: string;
  taxNumber?: string;
  receiptFooterNote?: string;
}