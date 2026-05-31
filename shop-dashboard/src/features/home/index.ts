// src/features/home/index.ts
// Barrel export - Makes entire feature importable as: import { useDashboard } from '@/features/home'

export { useDashboard } from './hooks/useDashboard';
export { useShopStatus } from './hooks/useShopStatus';
export { dashboardService } from './services/dashboardService';
export { shopStatusService } from './services/shopStatusService';

// Main Dashboard Component
export { default as DashboardContent } from './components/DashboardContent';

// Core UI Components
export { default as MetricsCards } from './components/MetricsCards';
export { default as AlertsPanel } from './components/OrdersTablePanel';
export { default as DashboardSidebar } from './components/DashboardSidebar';

// UI Primitives (Header usage)
export { StatusBadge } from './components/ui/StatusBadge';
export { ShopToggle } from './components/ui/ShopToggle';

// Services (Direct API access if needed)
export type { 
  MetricsData, 
  GraphData, 
  AlertsData 
} from './schemas/dashboardSchemas';



