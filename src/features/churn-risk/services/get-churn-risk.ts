import { httpClient } from "@/services/http";
import { fetchWithCache } from "@/shared/utils";

import type { ChurnRiskItem, ChurnRiskList } from "../types";

import { isChurnRiskList } from "./guards";

export class InvalidChurnRiskResponse extends Error {
  constructor() {
    super("GET /api/v1/churn-risk answered outside the contract.");
    this.name = "InvalidChurnRiskResponse";
  }
}

const CACHE_KEY = "churn-risk";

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
