# Change Proposal: s3-03-app-home-numbers

## Why

After signing in to the DistriLux manager mobile app (`F16`), the manager currently sees only a greeting and sign-out button. Managers need the home screen to display the four operational indicators for the current week — weekly revenue with comparison against the previous week, overdue customers and overdue total, churn-risk counts (`high` and `medium`), and revenue by seller — with refresh controls and offline cache fallback so the last retrieved numbers remain visible without connectivity.

## What Changes

- Add the `summary` feature (`src/features/summary/`) with its required barrel (`index.ts`), API service (`services/get-summary.ts`), data hook (`hooks/use-dashboard-summary.ts`), UI components (`components/summary-section.tsx` / cards), BRL/percentage formatting helpers, Portuguese copy (`messages.ts`), and automated tests (`__tests__/`).
- Call `GET /api/v1/dashboard/summary` through `httpClient` (`@/services/http`) wrapped in `fetchWithCache` (`@/shared/utils`), preserving `RN-14` (the app only calls the portal API, never the ERP).
- Render the prototype home screen layout using tokens from `src/styles/tokens.json` (adding semantic tokens for the dark hero card, soft danger/warning surfaces, and accent highlights):
  - Header with greeting (`Olá, <firstName>`), `Esta semana` title, and user initials badge.
  - Refresh bar with an explicit `Atualizar` button and last updated time (`atualizado às HH:mm`).
  - Offline/cached notice banner displaying the timestamp of the last successful load whenever cached data is shown (`fresh === false`).
  - Dark hero card for `Faturamento da semana` in BRL (`R$ ...`) with variation vs. previous week (or zero-baseline message when `changePct === null`).
  - Side-by-side `EM ATRASO` (count + overdue BRL) and `EM RISCO` (`X alto` + `Y médio`) cards.
  - `Por vendedor` card listing each seller and weekly revenue in BRL.
- Compose `ManagerApp` (`@/features/auth`) and `SummarySection` (`@/features/summary`) in `src/app/index.tsx` via a render slot so features never import each other (`R2`).
- Surface session `credential` and an `onUnauthorized` handler from `useManagerSession` so a `401` on `/api/v1/dashboard/summary` expires the local session cleanly.

## Scope

### In Scope

- `src/features/summary/` module (barrel, service, hook, components, tests).
- Updating `src/styles/tokens.json` with semantic colors needed for the prototype cards (zero literal hex values in components, `R6`).
- Minimal slot composition in `src/features/auth/components/manager-app.tsx`, `src/features/auth/components/home.tsx`, `src/features/auth/hooks/use-manager-session.ts`, and `src/app/index.tsx`.
- Automated Jest + React Native Testing Library tests using `@test/render` and `@test/mocks/http`.
- JavaScript-only change: no new native modules, permissions, or EAS native rebuild required.

### Out of Scope

- Full `Risco` and `Avisos` screens are outside this home-screen refinement.

- Direct ERP integration (`RN-14`).

## Impact

- **User Experience:** Delivers the complete manager home screen with BRL-formatted weekly KPIs, explicit refresh control, and resilient offline viewing.
- **Architecture:** Strictly preserves mobile rules `R1`–`R7` (route composition in `src/app/index.tsx`, zero cross-feature imports, mandatory feature barrel `index.ts`, single HTTP boundary, tokenized styles, co-located `__tests__/`).
- **Offline Data:** Uses `fetchWithCache` so cached numbers and their timestamp appear when the backend is unreachable, and cache continues to be cleared on sign-out/session expiration (`session-end-clears-cache`).
- **Native / Permissions:** None (JS-only change).

## Prototype refinements

- Place the DistriLux mark, signed-in greeting, title, and initials in a safe-area header and add a persistent bottom bar for Início, Risco, Avisos, and Sair.
- Add a historical revenue week selector backed by the portal's existing weekly revenue endpoint. Overdue and risk counts continue to represent the current snapshot.
- Support native pull-to-refresh and retain the explicit refresh button as an accessible alternative.
