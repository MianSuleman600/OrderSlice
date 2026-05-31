export interface Shop {
  id: string;
  name: string;
  status: 'pending' | 'active' | 'suspended' | 'closed';
  isAcceptingOrders: boolean;
  ordersPausedAt: string | null;
  owner: {
    fullName: string;
    email: string;
  };
  createdAt: string;
}