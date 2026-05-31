export interface Invite {
  id: string;
  email: string;
  expiresAt: string;
  used: boolean;
  inviteUrl: string;
  lead: {
    name: string;
    shopName: string;
  };
}