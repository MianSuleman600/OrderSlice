'use client';

import NotificationBell from '@/features/notifications/components/NotificationBell';
import GlobalSearch from '@/components/GlobalSearch';
import ThemeToggle from '@/components/ThemeToggle';
import ProfileDropdown from '@/components/ProfileDropdown';

export default function AdminHeader() {
  return (
    <header className="flex items-center justify-between h-16 px-6 border-b bg-card">
      <div className="flex items-center gap-4">
        <GlobalSearch />
      </div>
      <div className="flex items-center gap-2">
        <NotificationBell />
        <ThemeToggle />
        <ProfileDropdown />
      </div>
    </header>
  );
}
