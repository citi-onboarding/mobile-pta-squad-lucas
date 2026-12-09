import type { ReactNode } from "react";

export type SummarySellerBreakdown = {
  sellerId: string | null;
  sellerName: string;
  revenueCents: number;
  sharePct: number;
};

export type WeeklyRevenue = {
  weekStart: string;
  weekEnd: string;
  totalCents: number;
  previousWeekCents: number;
  changePct: number | null;
  bySeller: SummarySellerBreakdown[];
};

export type DashboardSummary = {
  revenue: WeeklyRevenue;
  overdue: {
    customerCount: number;
    totalOverdueCents: number;
  };
  churnRisk: {
    highCount: number;
    mediumCount: number;
  };
};

export type SummarySectionProps = {
  credential: string;
  onUnauthorized: () => void;
  renderHome?: (props: {
    summary: ReactNode;
    refreshing: boolean;
    onRefresh: () => void;
    onHome: () => void;
  }) => ReactNode;
};
