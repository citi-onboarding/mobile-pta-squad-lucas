import type { DashboardSummary, WeeklyRevenue } from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDate(value: unknown): value is string {
  return typeof value === "string" && CALENDAR_DATE.test(value);
}

function isSellerBreakdown(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value.sellerId === null || typeof value.sellerId === "string") &&
    typeof value.sellerName === "string" &&
    isCount(value.revenueCents)
  );
}

/** Checks only the fields the home shows; other fields are ignored. */
export function isWeeklyRevenue(value: unknown): value is WeeklyRevenue {
  return (
    isRecord(value) &&
    isCalendarDate(value.weekStart) &&
    isCalendarDate(value.weekEnd) &&
    isCount(value.totalCents) &&
    (value.changePct === null || typeof value.changePct === "number") &&
    Array.isArray(value.bySeller) &&
    value.bySeller.every(isSellerBreakdown)
  );
}

export function isDashboardSummary(value: unknown): value is DashboardSummary {
  return (
    isRecord(value) &&
    isWeeklyRevenue(value.revenue) &&
    isRecord(value.overdue) &&
    isCount(value.overdue.customerCount) &&
    isCount(value.overdue.totalOverdueCents) &&
    isRecord(value.churnRisk) &&
    isCount(value.churnRisk.highCount) &&
    isCount(value.churnRisk.mediumCount)
  );
}
