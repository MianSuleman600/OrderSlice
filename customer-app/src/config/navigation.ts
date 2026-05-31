import { Home, ClipboardList, Heart, User, History } from 'lucide-react';

export const MAIN_NAV_LINKS = [
  { id: 'discover', label: 'Discover', shortLabel: 'Home', href: '/', icon: Home },
  { id: 'orders', label: 'My Orders', shortLabel: 'Orders', href: '/orders', icon: History },
  { id: 'saved', label: 'Saved', shortLabel: 'Saved', href: '/stash', icon: Heart },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', href: '/profile', icon: User },
] as const;

// Helper to get links by IDs
export function getNavLinks(ids: readonly (typeof MAIN_NAV_LINKS[number]['id'])[]) {
  return ids.map((id) => MAIN_NAV_LINKS.find((link) => link.id === id)!);
}
