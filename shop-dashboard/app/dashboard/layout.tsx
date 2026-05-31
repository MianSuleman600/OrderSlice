import type { ReactNode } from 'react';
import DashboardLayoutShell from '@/src/layouts/DashboardLayoutShell';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardLayoutShell>{children}</DashboardLayoutShell>;
}
