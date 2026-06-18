import { NotificationsPageContent } from '@/features/notifications/components/NotificationsPageContent';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';

export const metadata = {
  title: 'Notifications - OrderSlice',
  description: 'View your order and promotional notifications',
};

export default function NotificationsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <CustomerNavbar />
      <main className="flex-1 pb-24 md:pb-0">
        <NotificationsPageContent />
      </main>
      <CustomerFooter />
      <MobileBottomNav />
    </div>
  );
}
