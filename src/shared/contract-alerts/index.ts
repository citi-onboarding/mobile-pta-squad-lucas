import { useSyncExternalStore } from "react";

import { httpClient } from "@/services/http";
import { onSessionRejected, onSignedOut } from "@/services/session";

import { fetchWithCache } from "../utils";

/**
 * Contracts that ask the manager to act (US-017, RN-11): the notice deadline
 * passed, or it falls in the notice window. The backend classifies each
 * contract (`status.kind`) and counts the days; nothing is recalculated here,
 * as on the web portal's banner. Shared because the home and Avisos both
 * read it (R2), and the tab bar shows how many there are.
 */
export type ContractAlertKind = "NOTICE_OVERDUE" | "NOTIFY_BY";

export type ContractAlert = {
  id: string;
  number: string;
  customerName: string;
  customerCode: string;
  kind: ContractAlertKind;
  /** Calendar date `YYYY-MM-DD`. */
  noticeDeadline: string;
  /** Negative once the deadline passed. */
  daysUntilDeadline: number;
  endDate: string;
  noticeDays: number;
  autoRenew: boolean;
  hasAmendment: boolean;
};

export class InvalidContractsResponse extends Error {
  constructor() {
    super("GET /api/v1/contracts answered outside the contract.");
    this.name = "InvalidContractsResponse";
  }
}

const KINDS = ["EXPIRED", "NOTICE_OVERDUE", "NOTIFY_BY", "ON_TRACK"];
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const isDay = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

function isContract(value: unknown): boolean {
  if (!isObject(value) || !isObject(value.customer) || !isObject(value.status))
    return false;
  return (
    typeof value.id === "string" &&
    typeof value.number === "string" &&
    typeof value.customer.name === "string" &&
    typeof value.customer.code === "string" &&
    isDay(value.endDate) &&
    isDay(value.noticeDeadline) &&
    Number.isInteger(value.noticeDays) &&
    Number.isInteger(value.daysUntilDeadline) &&
    typeof value.autoRenew === "boolean" &&
    typeof value.hasAmendment === "boolean" &&
    KINDS.includes(value.status.kind as string)
  );
}

type RawContract = {
  id: string;
  number: string;
  customer: { code: string; name: string };
  endDate: string;
  noticeDays: number;
  noticeDeadline: string;
  autoRenew: boolean;
  hasAmendment: boolean;
  status: { kind: string };
  daysUntilDeadline: number;
};

// Overdue notices first, the most late on top; then the next deadlines.
const priority = (a: ContractAlert, b: ContractAlert) =>
  a.kind === b.kind
    ? a.daysUntilDeadline - b.daysUntilDeadline
    : a.kind === "NOTICE_OVERDUE"
      ? -1
      : 1;

/** Reads the contracts and keeps those that ask for action, in priority. */
export async function getContractAlerts(credential: string) {
  const startedIn = session;
  const result = await fetchWithCache<ContractAlert[]>(
    "contract-alerts",
    async () => {
      const body = await httpClient.get<unknown>("/api/v1/contracts", {
        credential,
      });
      if (!Array.isArray(body) || !body.every(isContract))
        throw new InvalidContractsResponse();
      return (body as RawContract[])
        .filter(
          (c) =>
            c.status.kind === "NOTICE_OVERDUE" || c.status.kind === "NOTIFY_BY",
        )
        .map((c) => ({
          id: c.id,
          number: c.number,
          customerName: c.customer.name,
          customerCode: c.customer.code,
          kind: c.status.kind as ContractAlertKind,
          noticeDeadline: c.noticeDeadline,
          daysUntilDeadline: c.daysUntilDeadline,
          endDate: c.endDate,
          noticeDays: c.noticeDays,
          autoRenew: c.autoRenew,
          hasAmendment: c.hasAmendment,
        }))
        .sort(priority);
    },
  );
  // A list read for an account that has since left does not reach the badge.
  if (startedIn === session) setAlertCount(result.data.length);
  return result;
}

// How many alerts the tab bar shows: the last list read in this session.
let alertCount: number | null = null;
const listeners = new Set<() => void>();
function setAlertCount(value: number | null) {
  alertCount = value;
  listeners.forEach((listener) => listener());
}
// Counts the sessions that ended, so a late answer is told apart.
let session = 0;
const forget = () => {
  session += 1;
  setAlertCount(null);
};
onSignedOut(forget);
onSessionRejected(forget);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The number of contract alerts, or `null` before the first read. */
export function useAlertCount() {
  return useSyncExternalStore(subscribe, () => alertCount);
}
