export type TableStatus = 'available' | 'occupied' | 'reserved' | 'maintenance';
export type TableSection = 'Indoor' | 'Outdoor' | 'VIP' | 'Balcony';

export interface ShopTable {
  id: string;
  shopId: string;
  tableNumber: string;
  capacity: number;
  section: TableSection;
  status: TableStatus;
  qrCode: string | null;
  isActive: boolean;
  activeOrderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TableFormData {
  tableNumber: string;
  capacity: number;
  section: TableSection;
  status: TableStatus;
}

export interface TableListResponse {
  tables: ShopTable[];
  total: number;
  page: number;
  limit: number;
}

export interface BulkTableInput {
  tables: TableFormData[];
}
