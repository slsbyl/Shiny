import { api, unwrap } from "@/lib/api";

export type AnalyticsRange = "7d" | "30d" | "90d" | "12m" | "all";

export interface AnalyticsTotals {
  orders: number;
  cancelled: number;
  revenue: number;
  productSales: number;
  shipping: number;
  itemsSold: number;
  cost: number;
  profit: number;
  margin: number;
  averageOrder: number;
  costCoverage: number;
}

export interface Analytics {
  range: AnalyticsRange;
  bucket: "day" | "week" | "month";
  from: string | null;
  to: string;
  totals: AnalyticsTotals;
  previous: AnalyticsTotals | null;
  series: { date: string; orders: number; revenue: number; profit: number }[];
  topProducts: { productId: string | null; name: string; quantity: number; revenue: number; profit: number; costKnown: boolean }[];
  byStatus: { status: string; count: number }[];
  byGovernorate: { governorate: string; orders: number; revenue: number }[];
  missingCost: { _id: string; name: string }[];
}

export const analyticsApi = {
  get: async (range: AnalyticsRange) => unwrap<{ analytics: Analytics }>(await api.get("/analytics", { params: { range } })).analytics,
};
