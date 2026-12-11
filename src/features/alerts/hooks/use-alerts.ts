import { getContractAlerts } from "@/shared/contract-alerts";
import { useSessionQuery } from "@/shared/hooks";

import { messages } from "../messages";

const failure = { network: messages.network, server: messages.server };

/** The contracts asking for action, with loading, failure and refresh. */
export function useAlerts() {
  return useSessionQuery("alerts", getContractAlerts, failure);
}
