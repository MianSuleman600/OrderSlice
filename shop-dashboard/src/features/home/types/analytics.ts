export type AnalyticsData = {
  summary: {
    totalOrders: number;
    totalRevenue: number;
    avgOrderValue: number;
  };
  revenueTrend: Array<{
    date: string;
    revenue: number;
    orders: number;
  }>;
  topItems: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
  peakHours: Array<{
    day: string;
    hour: number;
    count: number;
  }>;
};
