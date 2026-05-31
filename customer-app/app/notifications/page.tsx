// app/notifications/page.tsx
// Notification center page

import { NotificationsPageContent } from '@/features/notifications/components/NotificationsPageContent';

export const metadata = {
  title: 'Notifications - OrderSlice',
  description: 'View your order and promotional notifications',
};

export default function NotificationsPage() {
  return <NotificationsPageContent />;
}
