import { httpClient } from "@/services/http";
import { fetchWithCache } from "@/shared/utils";

import type { ChurnRiskDetail, ChurnRiskItem, ChurnRiskList } from "../types";

import { isChurnRiskList } from "./guards";

export class InvalidChurnRiskResponse extends Error {
  constructor() {
    super("GET /api/v1/churn-risk answered outside the contract.");
    this.name = "InvalidChurnRiskResponse";
  }
}

const CACHE_KEY = "churn-risk";

const text = (value: unknown) => (typeof value === "string" ? value : null);

/**
 * The extra facts, read leniently: a missing field or one of another type
 * leaves that line out of the sheet, and never fails the list.
 */
function readDetail(raw: Record<string, unknown>): ChurnRiskDetail {
  const contact = raw.contact as
    | { contactedAt?: unknown; recordedBy?: { name?: unknown } | null }
    | null
    | undefined;
  const at = text(contact?.contactedAt);
  const by = text(contact?.recordedBy?.name);
  return {
    code: text(raw.customerCode),
    segment: text(raw.segment),
    revenue12mCents:
      typeof raw.revenue12mCents === "number" &&
      Number.isFinite(raw.revenue12mCents)
        ? raw.revenue12mCents
        : null,
    contact: at && by ? { at, by } : null,
  };
}

function pick(item: ChurnRiskItem): ChurnRiskItem {
  const {
    customerId,
    customerName,
    seller,
    band,
    mainReason,
    calculatedAt,
    lastPurchaseDate,
  } = item;
  return {
    customerId,
    customerName,
    seller,
    band,
    mainReason,
    calculatedAt,
    lastPurchaseDate,
    detail: readDetail(item as unknown as Record<string, unknown>),
  };
}

/**
 * Reads the churn-risk list from the portal backend (never the ERP, RN-14),
 * falling back to the last stored copy without connectivity. The body is
 * validated before it is stored, so an invalid answer is never cached.
 */
export function getChurnRisk(credential: string) {
  return fetchWithCache<ChurnRiskList>(CACHE_KEY, async () => {
    const body = await httpClient.get<unknown>("/api/v1/churn-risk", {
      credential,
    });
    if (!isChurnRiskList(body)) throw new InvalidChurnRiskResponse();
    return { items: body.items.map(pick), calculatedAt: body.calculatedAt };
  });
}
