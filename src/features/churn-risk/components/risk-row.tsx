import { Text, View } from "react-native";

import { PressableScale, useElevation } from "@/shared/components";
import { formatCalendarDate } from "@/shared/utils";
import { radius } from "@/styles/tokens";

import { messages } from "../messages";
import type { ChurnRiskBand, ChurnRiskItem } from "../types";
import { formatDate } from "../utils/format-dates";

// The band's color, in the side mark and its name (tokens, R6); the band is
// named in text, so it never depends on color alone.
export const bandStyle: Record<ChurnRiskBand, { mark: string; text: string }> =
  {
    HIGH: { mark: "bg-danger", text: "text-danger" },
    MEDIUM: { mark: "bg-amber", text: "text-warning" },
  };

// The figure that explains the reason: "84 dias", "62% menos", "3 títulos
// vencidos". Only the first one is stressed, so the sentence still reads.
const FIGURE =
  /\d+(?:[.,]\d+)?%?(?:\s(?:dias?|meses|m[eê]s|t[ií]tulos?(?:\s+vencidos?)?|pedidos?(?:\s+faturados?)?|menos|mais))?/i;

/** The main reason, with its figure in bold when one is found. */
export function Reason({ text }: { text: string }) {
  const match = FIGURE.exec(text);
  if (!match) {
    return <Text className="font-sans text-body text-ink-soft">{text}</Text>;
  }
  const start = match.index;
  const end = start + match[0].length;
  return (
    <Text className="font-sans text-body text-ink-soft">
      {text.slice(0, start)}
      <Text className="font-semibold text-ink">{text.slice(start, end)}</Text>
      {text.slice(end)}
    </Text>
  );
}

// Joins parts as sentences without doubling a period ("S.A.." → "S.A.").
const sentences = (parts: string[]) =>
  parts.map((part) => part.replace(/\.$/, "")).join(". ");

export function RiskRow({
  item,
  listDate,
  onOpen,
}: {
  item: ChurnRiskItem;
  listDate: string | null;
  /** Opens the customer's detail sheet. */
  onOpen: () => void;
}) {
  const card = useElevation("card");
  const rowDate = formatDate(item.calculatedAt);
  // Seller, last purchase and a different calculation date, on one line.
  const meta = [
    item.seller?.name ?? messages.noSeller,
    item.lastPurchaseDate
      ? messages.lastPurchase(formatCalendarDate(item.lastPurchaseDate))
      : null,
    rowDate === listDate ? null : messages.calculatedOn(rowDate),
  ].filter((part): part is string => part !== null);

  return (
    <PressableScale
      testID="churn-risk-row"
      accessibilityRole="button"
      // The name holds all the visible text, as on the other cards (WCAG 2.5.3).
      accessibilityLabel={sentences([
        item.customerName,
        messages.band[item.band],
        item.mainReason,
        ...meta,
      ])}
      accessibilityHint={messages.openDetail}
      onPress={onOpen}
      // The shadow goes on the moving box, rounded like the card.
      style={[{ borderRadius: parseInt(radius.card, 10) }, card]}
      className="gap-1.5 rounded-card bg-surface py-card pl-5 pr-card"
    >
      <View
        className={`absolute bottom-4 left-0 top-4 w-[3px] rounded-r-full ${bandStyle[item.band].mark}`}
      />
      <View className="flex-row items-baseline justify-between gap-3">
        <Text
          className="flex-1 font-bold text-headline text-ink"
          numberOfLines={2}
        >
          {item.customerName}
        </Text>
        <Text
          className={`font-semibold text-caption ${bandStyle[item.band].text}`}
        >
          {messages.band[item.band]}
        </Text>
      </View>
      <Reason text={item.mainReason} />
      <View className="flex-row flex-wrap items-baseline gap-x-1.5">
        {/* The dot ends the part before it, so a wrapped line never starts with it. */}
        {meta.map((part, index) => (
          <View key={part} className="flex-row items-baseline gap-x-1.5">
            <Text className="font-medium text-meta text-ink-muted">{part}</Text>
            {index < meta.length - 1 ? (
              <Text className="font-medium text-meta text-ink-muted">·</Text>
            ) : null}
          </View>
        ))}
      </View>
    </PressableScale>
  );
}
