export type ChurnRiskBand = "HIGH" | "MEDIUM";

export type ChurnRiskItem = {
  customerId: string;
  customerName: string;
  seller: { id: string; name: string } | null;
  band: ChurnRiskBand;
  mainReason: string;
  calculatedAt: string;
  /** Calendar date `YYYY-MM-DD`, or `null` when the customer never bought. */
  lastPurchaseDate: string | null;
};

export type ChurnRiskList = {
  items: ChurnRiskItem[];
  calculatedAt: string | null;
};
