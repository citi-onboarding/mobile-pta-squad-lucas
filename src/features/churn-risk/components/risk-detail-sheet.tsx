import { Text, View } from "react-native";

import { BottomSheet, SheetRow } from "@/shared/components";
import { formatCalendarDate, formatMoneyRounded } from "@/shared/utils";

import { messages } from "../messages";
import type { ChurnRiskItem } from "../types";
import { formatDate } from "../utils/format-dates";

import { bandStyle, Reason } from "./risk-row";

type RiskDetailSheetProps = {
  /** The customer shown; kept while the sheet slides away. */
  item: ChurnRiskItem | null;
  open: boolean;
  onClose: () => void;
};

/**
 * One customer at risk, in full: the band and its reason, then the facts the
 * portal already has. Read only: contacting the customer lives on the web.
 */
export function RiskDetailSheet({ item, open, onClose }: RiskDetailSheetProps) {
  if (!item) return null;
  // A copy stored before these fields existed has no detail.
  const detail = item.detail ?? {
    code: null,
    segment: null,
    revenue12mCents: null,
    contact: null,
  };
  const subtitle = [
    detail.code ? messages.detail.code(detail.code) : null,
    detail.segment,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={item.customerName}
      subtitle={subtitle || undefined}
    >
      <View className="gap-1.5 rounded-card bg-background p-4">
        <Text
          className={`font-semibold text-meta ${bandStyle[item.band].text}`}
        >
          {messages.band[item.band]}
        </Text>
        <Reason text={item.mainReason} />
      </View>
      <View>
        <SheetRow
          label={messages.detail.seller}
          value={item.seller?.name ?? messages.noSeller}
        />
        <SheetRow
          label={messages.detail.lastPurchase}
          value={
            item.lastPurchaseDate
              ? formatCalendarDate(item.lastPurchaseDate)
              : messages.detail.noPurchase
          }
        />
        {detail.revenue12mCents === null ? null : (
          <SheetRow
            label={messages.detail.revenue12m}
            value={formatMoneyRounded(detail.revenue12mCents)}
          />
        )}
        <SheetRow
          label={messages.detail.contact}
          value={
            detail.contact
              ? messages.detail.contactBy(
                  formatDate(detail.contact.at),
                  detail.contact.by,
                )
              : messages.detail.noContact
          }
        />
        <SheetRow
          label={messages.detail.calculated}
          value={formatDate(item.calculatedAt)}
        />
      </View>
    </BottomSheet>
  );
}
