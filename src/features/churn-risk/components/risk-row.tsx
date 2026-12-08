import { Text, View } from "react-native";

import { messages } from "../messages";
import type { ChurnRiskBand, ChurnRiskItem } from "../types";
import { formatCalendarDate, formatDate } from "../utils/format-dates";

// Text and border from the tokens (R6); the band is always named in text.
const bandStyle: Record<ChurnRiskBand, { border: string; text: string }> = {
  HIGH: { border: "border-danger", text: "text-danger" },
  MEDIUM: { border: "border-warning", text: "text-warning" },
};

export function RiskRow({
  item,
  listDate,
}: {
  item: ChurnRiskItem;
  listDate: string | null;
}) {
  const rowDate = formatDate(item.calculatedAt);
  const style = bandStyle[item.band];
  return (
    <View testID="churn-risk-row" className="gap-1 rounded-lg bg-surface p-4">
      <View
        className={`self-start rounded-full border px-2 py-0.5 ${style.border}`}
      >
        <Text className={`font-medium text-sm ${style.text}`}>
          {messages.band[item.band]}
        </Text>
      </View>
      <Text className="font-semibold text-base text-ink">
        {item.customerName}
      </Text>
      <Text className="font-sans text-sm text-ink-muted">
        {item.seller?.name ?? messages.noSeller}
      </Text>
      <Text className="font-sans text-base text-ink">{item.mainReason}</Text>
      {item.lastPurchaseDate ? (
        <Text className="font-sans text-sm text-ink-muted">
          {messages.lastPurchase(formatCalendarDate(item.lastPurchaseDate))}
        </Text>
      ) : null}
      {rowDate === listDate ? null : (
        <Text className="font-sans text-sm text-ink-muted">
          {messages.calculatedOn(rowDate)}
        </Text>
      )}
    </View>
  );
}
