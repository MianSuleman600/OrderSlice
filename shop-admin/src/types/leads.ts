export interface Lead {
  id: string;
  name: string;
  shopName: string;
  phone: string;
  email: string;
  status: 'pending' | 'invited' | 'converted' | 'rejected';
  planId?: string | null;
  planName?: string;
  createdAt: string;
  inviteUrl?: string;
}

export interface InviteResponse {
  id: string;
  email: string;
  expiresAt: string;
  inviteUrl: string;
}