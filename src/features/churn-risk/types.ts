export type ChurnRiskBand = "HIGH" | "MEDIUM";

/** Facts the portal also returns; each is `null` when missing or odd. */
export type ChurnRiskDetail = {
  code: string | null;
  segment: string | null;
  revenue12mCents: number | null;
  contact: { at: string; by: string } | null;
};

export type ChurnRiskItem = {
  customerId: string;
  customerName: string;
  seller: { id: string; name: string } | null;
  band: ChurnRiskBand;
  mainReason: string;
  calculatedAt: string;
  /** Calendar date `YYYY-MM-DD`, or `null` when the customer never bought. */
  lastPurchaseDate: string | null;
  /** Absent in a copy stored before these fields were read. */
  detail?: ChurnRiskDetail;
};

export type ChurnRiskList = {
  items: ChurnRiskItem[];
  calculatedAt: string | null;
};
