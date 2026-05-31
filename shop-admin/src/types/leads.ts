export interface Lead {
  id: string;
  name: string;
  shopName: string;
  phone: string;
  email: string;
  status: 'pending' | 'invited' | 'converted' | 'rejected';
  createdAt: string;
  inviteUrl?: string;
}

export interface InviteResponse {
  id: string;
  email: string;
  expiresAt: string;
  inviteUrl: string;
}