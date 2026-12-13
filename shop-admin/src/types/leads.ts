export interface Lead {
  id: string;
  name: string;
  shopName: string;
  phone: string;
  email: string;
  status: 'pending' | 'invited' | 'converted' | 'rejected';
  planId?: string | null;
  planName?: string;
  finalPlanId?: string | null;
  finalAmount?: number | null;
  billingInterval?: string | null;
  negotiationNote?: string | null;
  createdAt: string;
  inviteUrl?: string;
}

export interface InviteResponse {
  id: string;
  email: string;
  expiresAt: string;
  emailSent: boolean;
  inviteUrl: string;
}

export interface ConfirmInviteResponse {
  lead: Lead;
  invite: InviteResponse;
}