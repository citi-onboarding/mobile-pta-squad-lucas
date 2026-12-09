import { ManagerApp } from "@/features/auth";
import { SummarySection } from "@/features/summary";

// The route imports screens through each feature's public API (R3) and
// composes them without cross-feature imports (R1, R2).
export default function Index() {
  return (
    <ManagerApp
      renderSummary={({ credential, onUnauthorized, renderHome }) => (
        <SummarySection
          credential={credential}
          onUnauthorized={onUnauthorized}
          renderHome={renderHome}
        />
      )}
    />
  );
}
