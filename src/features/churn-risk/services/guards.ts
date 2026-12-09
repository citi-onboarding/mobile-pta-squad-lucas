import type { ChurnRiskItem, ChurnRiskList } from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSeller(value: unknown): value is ChurnRiskItem["seller"] {
  return (
    value === null ||
    (isRecord(value) &&
      typeof value.id === "string" &&
      typeof value.name === "string")
  );
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isLastPurchaseDate(value: unknown): value is string | null {
  return (
    value === null || (typeof value === "string" && CALENDAR_DATE.test(value))
  );
}

function isChurnRiskItem(value: unknown): value is ChurnRiskItem {
  return (
    isRecord(value) &&
    typeof value.customerId === "string" &&
    typeof value.customerName === "string" &&
    isSeller(value.seller) &&
    (value.band === "HIGH" || value.band === "MEDIUM") &&
    typeof value.mainReason === "string" &&
    typeof value.calculatedAt === "string" &&
    isLastPurchaseDate(value.lastPurchaseDate)
  );
}

/** Checks only the fields the list shows; other fields are ignored. */
export function isChurnRiskList(value: unknown): value is ChurnRiskList {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isChurnRiskItem) &&
    (value.calculatedAt === null || typeof value.calculatedAt === "string")
  );
}
