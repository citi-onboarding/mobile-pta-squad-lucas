---
change_id: s3-06-churn-risk
date: 2026-12-08
status: in-progress
owners: [João]
tags: [churn-risk, offline, navigation, auth, US-016]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-09-s3-06-churn-risk/
---

# Churn-risk list in the manager app

## Objective

Lets the sales manager open, from the home, the customers at high or medium churn risk with seller, band, main reason, calculation date and last purchase, refresh them from the portal backend (never the ERP, RN-14), and still read the last list without connectivity (US-016, RN-20, card S3-06).

## Change made

- New feature `src/features/churn-risk`: `getChurnRisk` reads `GET /api/v1/churn-risk` (S3-01) through `httpClient` inside `fetchWithCache("churn-risk", …)`. A guard checks the fields the screen uses before the copy is stored, and only those seven item fields are kept on the device. `useChurnRisk` keeps one `fetchList` for the first load, "Tentar novamente" and pull-to-refresh. `ChurnRiskList` renders the states and a `FlatList` with `refreshing`/`onRefresh`, and `RiskRow` renders each customer.
- Route `src/app/churn-risk.tsx`. `src/app/_layout.tsx` moved from `Slot` to an expo-router `Stack`: the home has no header, and the list has the header "Clientes em risco" in token colors.
- `src/services/session` gained `reportSessionRejected()` / `onSessionRejected()`. `useManagerSession` subscribes and, only while signed in, ends the local session with the expired message. This lets a `401` from any feature reuse the S1-05 outcome without a feature-to-feature import (R2).
- Header refresh (team decision, WD of 2026-12-07): `ChurnRiskList` sets `headerRight` with `<Stack.Screen options>` to a new shared `RefreshButton` (`src/shared/components`), a circular SVG arrow in the `brand` token color that spins while busy. `useChurnRisk` exposes `busy` (loading or refreshing); the button refreshes a shown list and retries on the error screen. `ChurnRiskBody` renders the states, so the header is declared once.
- The auth home gained a temporary "Clientes em risco" button (`router.push("/churn-risk")`), to be replaced by the S3-03 home card.
- Dates: calculation instants are formatted in the device time zone. `lastPurchaseDate` is a calendar date formatted from the string, because `new Date("YYYY-MM-DD")` is UTC midnight and would show the previous day in Recife.

## Resulting behavior

- From the home, "Clientes em risco" opens the list. The system back action returns to the home.
- Each row shows the customer, the seller ("Sem vendedor" when there is none), "Risco alto"/"Risco médio" as text with a token-colored border, the main reason and "Última compra em dd/MM/yyyy" (omitted without purchases). Rows keep the server order.
- "Calculado em dd/MM/yyyy" sits above the list, and a row calculated on another day shows its own date.
- Loading indicator ("Carregando clientes em risco…"). Empty states: "Nenhum cliente em risco alto ou médio." and "O risco de churn ainda não foi calculado.".
- Error with "Tentar novamente": the server message, or the connectivity message when nothing was ever fetched. A response outside the contract counts as an error.
- Pull-to-refresh and the "Atualizar lista" button at the right of the header query the portal again. While a query runs, the button spins and is disabled, so a second press sends nothing; pulling also spins it. On the error screen the button retries. A server error keeps the list on screen with the reason in a notice.
- Without connectivity or on timeout: the last list with "Sem conexão. Mostrando dados de HH:mm" (or `dd/MM às HH:mm` when fetched on another day), in a polite live region. A later success removes the notice.
- A `401` from the list ends the session: credential, identity and cached copies are removed, and the sign-in form shows "Sua sessão expirou. Entre novamente.". Back does not reveal the list. Without a stored session, the route leads to sign-in and sends no request.

## Impact

- **Navigation:** the root layout is now a stack, with the new route `/churn-risk`. Future screens (S3-03) are added as `Stack.Screen` entries.
- **API:** consumes `GET /api/v1/churn-risk` from backend PR #34 (S3-01, not merged at the time of writing) unchanged. Only `customerId`, `customerName`, `seller`, `band`, `mainReason`, `calculatedAt` and `lastPurchaseDate` of each item, plus the top-level `calculatedAt`, are read.
- **Auth:** a `401` on any data query now ends the session (auth delta spec). The behavior on reopening is unchanged.
- **Release:** JavaScript only. There is no new dependency, config plugin, permission or environment variable, so no new native build is needed.
- **Platforms:** same behavior on Android, iOS and web. The header button refreshes on every platform; pull-to-refresh adds the touch gesture on Android and iOS.
- **Privacy:** customer and seller names are cached unencrypted like every cached query, and removed when the session ends, including on a `401` from this list.
- **Risk:** S3-03 also edits the home. The temporary button is one isolated element in `home.tsx`.

## Validations executed

- Red, cycle 1: `pnpm exec jest src/features/churn-risk` → `Tests: 19 failed, 19 total`, all on assertions (13× missing `churn-risk-row`, the rest on missing texts or labels).
- Green and Refactor, cycle 1: same command → `Tests: 19 passed, 19 total`.
- Red, cycle 2: `pnpm exec jest src/features/churn-risk/__tests__/churn-risk-navigation.test.tsx src/services/session/__tests__/session-rejected.test.ts src/features/auth/__tests__/session-rejected.test.tsx` → `Tests: 5 failed, 2 passed, 7 total`. The two passing tests are guards (unsubscribe, rejection while signed out) that pass against a no-op signal by construction.
- Green and Refactor, cycle 2: same command → `Tests: 7 passed, 7 total`. Refactor run with the feature, the session service and the auth signal test → `Tests: 35 passed, 35 total`.
- Red, cycle 3: `pnpm exec jest src/features/churn-risk/__tests__/churn-risk-list.test.tsx` → `Tests: 2 failed, 19 passed, 21 total` (missing "Última compra em …"). Green → `Tests: 21 passed, 21 total`.
- Red, cycle 4 (header refresh button): `pnpm exec jest src/features/churn-risk/__tests__/churn-risk-list.test.tsx src/shared/components/__tests__/refresh-button.test.tsx` → `Tests: 5 failed, 21 passed, 26 total`, all `Unable to find an element with role: button, name: Atualizar lista`. Green and Refactor (`ChurnRiskBody`) → `Tests: 26 passed, 26 total`.
- `pnpm format:check` → `All matched files use Prettier code style!`
- `pnpm verify` → typecheck and lint (`--max-warnings=0`) clean, `Test Suites: 19 passed, 19 total`, `Tests: 140 passed, 140 total`, tooling `# pass 18 # fail 0`, `openspec validate --all --strict` `Totals: 3 passed, 0 failed`, skills check passed.
- `pnpm test:coverage` → all files 96.13% statements / 92.16% branches / 96.03% functions / 99.12% lines. `features/churn-risk`, `refresh-button.tsx` and `session-rejected.ts` at 100% statements.
- `pnpm build` → exported Android, iOS and web, including `/churn-risk`.
- `pnpm run doctor`: Not applicable, because neither dependencies nor `app.json` changed.
- Manual check on web, at 390 px and 768 px, with Metro web and a simulated portal API that answers the S3-01 contract (no real backend, no ERP): list, rows without seller, without purchase and calculated on another day, then the browser offline and the list reopened with the notice. A web GIF and screenshots are attached to the pull request.
- Manual check of the header button on web, at 390 px and 768 px, against the same simulated API: the arrow sits at the right of the title, spins while the request runs, the button reports `aria-busy="true"` and `aria-disabled="true"` meanwhile and `aria-busy="false"` after the answer, and two quick presses sent one request.
- Manual check on Android: done on a physical device with Expo Go against the same simulated API (list with customer, seller, band, reason and last purchase; pull-to-refresh; airplane mode showing the offline notice with the last list). A screen recording of this run is attached to the pull request as a GIF.
- Review fix: an unreadable stored session leads to sign-in without a list request (`churn-risk-navigation.test.tsx`). The test passed at once because it guards existing behavior. With the `.catch` on the session read removed, it failed with `Unable to find an element with accessibility label: E-mail`, and it passed again once restored.
- Known pre-existing warning: "A worker process has failed to exit gracefully" also appears when only the tests that predate this change run.

## Related artifacts

- Proposal: `openspec/changes/archive/2026-12-09-s3-06-churn-risk/proposal.md`
- Specs: `openspec/changes/archive/2026-12-09-s3-06-churn-risk/specs/churn-risk/spec.md`, `openspec/changes/archive/2026-12-09-s3-06-churn-risk/specs/auth/spec.md`
- Design: `openspec/changes/archive/2026-12-09-s3-06-churn-risk/design.md`
- Tasks: `openspec/changes/archive/2026-12-09-s3-06-churn-risk/tasks.md`
- ADR: Not applicable. The change adds a route, a stack layout and an in-process session-rejected signal. The signal extends the boundary set by ADR-0001 (session concerns live in `src/services/session`) without changing it, is about twenty lines, and can be removed without touching any contract. The stack is expo-router's default navigator. No dependency, data contract, security invariant or infrastructure changed, and no trade-off remains open.

## Usage

Set `EXPO_PUBLIC_API_URL` to the portal backend, sign in as a manager and choose "Clientes em risco" on the home. A feature that receives a `401` from a portal query calls `reportSessionRejected()` from `@/services/session` and leaves the screen, and the auth feature ends the session.

## Implementation notes

- Under Jest, the native stack header title is a prop of `RNSScreenStackHeaderConfig`, not a text node. The navigation test reads it from the visible header.
- The `RefreshControl` mock drops its props, so the tests fire `refresh` on the `FlatList` (`testID="churn-risk-list"`), which receives `onRefresh`.
- Tests that need navigation render through `renderRouterWithProviders` (`test/render-router.tsx`), which wraps expo-router's `renderRouter` in the same providers as `@test/render`. The navigation test mounts the real `src/app` routes; `@/styles/global.css` is faked in `test/setup.ts` because Metro, not Jest, compiles the Tailwind directives.
- With Testing Library 14, `renderRouterWithProviders` must be awaited, and `screen` comes from `@test/render`.
- Under Jest, `headerRight` of the native stack renders as regular elements, so the tests find the button by role and label.
- `RefreshButton` uses the `aria-busy` and `aria-disabled` props instead of `accessibilityState`: react-native-web turns only the ARIA props into `aria-busy`, and Testing Library reads either form. The shared `Button` from S1-05 still uses `accessibilityState`, so its busy state is not announced on web.
- The spinning value is created with `useState(() => new Animated.Value(0))`: the React Compiler lint rule forbids reading `ref.current` during render.
- A list cached before this change has no `lastPurchaseDate`. Its rows simply omit the line.
