export const ADMIN_ACCESS_LABELS = {
  platform: 'Platform admin',
  operations: 'Operations',
  finance: 'Finance',
  support: 'Support',
} as const;

export type AdminAccess = keyof typeof ADMIN_ACCESS_LABELS;

const pages: Record<Exclude<AdminAccess, 'platform'>, readonly string[]> = {
  operations: ['orders', 'alerts', 'leads', 'invitations', 'shops', 'media-reports'],
  finance: ['finance', 'payments', 'refunds', 'reports', 'subscriptions', 'plans'],
  support: ['support', 'orders'],
};

export function canViewAdminPage(access: AdminAccess, pathname: string) {
  const [, section, panel] = pathname.split('/');
  if (access !== 'platform' && section === 'plans' && panel === 'manage') return false;
  return access === 'platform' || section === 'profile' || pages[access].some(page => page === section);
}

export function adminHome(access: AdminAccess) {
  return access === 'platform' ? '/' : '/' + pages[access][0];
}
