import { NotificationsPageContent } from '@/features/notifications/components/NotificationsPageContent';
import CustomerNavbar from '@/src/layouts/CustomerNavbar';
import CustomerFooter from '@/src/layouts/CustomerFooter';
import MobileBottomNav from '@/src/layouts/MobileBottomNav';
import MobilePageHeader from '@/src/components/MobilePageHeader';

export const metadata = {
  title: 'Notifications - OrderSlice',
  description: 'View your order and promotional notifications',
};

export default function NotificationsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="hidden lg:block">
        <CustomerNavbar />
      </div>
      <MobilePageHeader title="Notifications" backHref="/" />
      <main className="flex-1 pb-28 lg:pb-12">
        <NotificationsPageContent />
      </main>
      <div className="hidden lg:block">
        <CustomerFooter />
      </div>
      <MobileBottomNav />
    </div>
  );
}
