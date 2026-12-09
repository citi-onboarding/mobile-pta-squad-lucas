# Technical Design: s3-03-app-home-numbers

## Overview

Introduce `src/features/summary/` to fetch, cache, and render the manager's weekly operational numbers on the mobile home screen while strictly respecting architecture rules `R1`–`R7` and `RN-14`.

## Architecture & Feature Isolation (`R1`–`R7`)

- **Feature Barrel (`R3`):** `src/features/summary/index.ts` exports `SummarySection` (and its prop types). Nothing outside `src/features/summary/` imports internal files of `summary`.
- **No Cross-Feature Imports (`R2`):** `src/features/auth/` does NOT import from `src/features/summary/`, and `src/features/summary/` does NOT import from `src/features/auth/`. Instead:
  - `useManagerSession` exposes `credential` on the `signedIn` state and an `expireSession` callback (reusing `endLocalSession()` + `messages.expired`).
  - `ManagerApp` exposes `credential`, `onUnauthorized`, and `renderHome` through its optional `renderSummary` slot. `SummarySection` supplies its content and refresh controls to `renderHome`. This lets `Home` keep the header and navigation fixed while the summary owns the selected week and refresh state.
  - `src/app/index.tsx` (`R1`) composes them:
    ```tsx
    <ManagerApp
      renderSummary={({ credential, onUnauthorized, renderHome }) => (
        <SummarySection
          credential={credential}
          onUnauthorized={onUnauthorized}
          renderHome={renderHome}
        />
      )}
    />
    ```
  - Existing `auth` unit/integration tests that mount `<ManagerApp />` without `renderSummary` remain isolated and pass without extra network stubs.
- **HTTP & Offline Cache Boundary (`R5`):**
  - `src/features/summary/services/get-summary.ts` passes the `credential` option to the shared HTTP client and wraps each portal request in `fetchWithCache`.
  - `fetchWithCache` returns `{ data, fresh, fetchedAt }`. The UI uses `fetchedAt` for the last-updated label and offline banner, adding the day when it is not today. The helper falls back to cache only on connectivity errors.
  - `services/guards.ts` checks every response body inside the cached request, so a body outside the contract throws `InvalidSummaryResponse` before it reaches the cache, as `churn-risk` does.
- **Design Tokens (`R6`):**
  - Extend `src/styles/tokens.json` with semantic tokens matching the prototype without introducing literal hex values in TSX:
    - `hero`: `#0F1B3D` (dark navy hero card background)
    - `accent`: `#F5A623` (amber highlight for revenue figure and avatar badge)
    - `dangerSurface`: `#FEF2F2`, `dangerBorder`: `#FECACA`
    - `warningSurface`: `#FFFBEB`, `warningBorder`: `#FDE68A`
    - `surfaceBorder`: `#E5E7EB`
- **Tests (`R7`):**
  - Co-located under `src/features/summary/__tests__/summary-section.test.tsx` and `get-summary.test.ts`.
  - Uses `@test/render` (`renderWithProviders`) and `@test/mocks/http` (`mockFetch`, `jsonResponse`). Never mocks `httpClient`.

## Decisions & Trade-offs

- **Refresh controls:** Add native `RefreshControl` to the scrolling content. Both the pull gesture and the explicit `Atualizar` button reuse the existing refresh orchestration.
- **Slot composition in `src/app/index.tsx`:** Keeps `R2` intact with zero coupling between `auth` and `summary`, and keeps `auth` tests completely unaffected.
- **Session expiration:** A `401` from either endpoint reaches the feature hook. The hook invokes `onUnauthorized` to end the session and clear cached business numbers.
- **No new native dependencies:** Pure React Native + NativeWind + existing `@react-native-async-storage/async-storage`, so no native rebuild or permission changes are needed.

## Prototype refinements

Render the branded header and bottom bar outside the scroll area, keeping the safe-area insets. Reuse project assets and design tokens for the prototype palette. Início returns to the current week and Sair uses the existing session sign-out. Show Risco and Avisos as unavailable until their destinations exist.

Keep the current summary request unchanged, and use GET /api/v1/dashboard/weekly-revenue?weekStart=YYYY-MM-DD only to look up a selected historical week. Use a separate cache key per historical week so the offline fallback cannot display numbers for another week. Refresh the current snapshot and the selected revenue, when applicable, through the portal.
