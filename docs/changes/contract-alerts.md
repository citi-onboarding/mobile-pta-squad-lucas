---
change_id: contract-alerts
date: 2026-12-09
status: in-progress
owners: [João]
tags: [mobile, alerts, contracts, US-017, app-frame, session, offline]
related_adrs: [ADR-0003]
openspec_change: openspec/changes/contract-alerts/
---

# Contract alerts in the Avisos tab, with the badge ready at sign-in

## Objective

Warn the manager, from the phone and even offline, about the contracts whose notice deadline passed or is close (US-017), with the count on the tab bar as soon as she signs in, and state plainly that orders waiting in finance are not available yet.

## Change made

- Route `src/app/alerts.tsx` and a third tab "Avisos" in `_layout.tsx`, mounted with the app (`lazy: false`); the frame's tab list (`frame/tabs.ts`) gains the tab and the tab bar draws the badge (`CountBadge`, pulsing on a new count except with reduced motion).
- `src/shared/contract-alerts`: `GET /api/v1/contracts` through `fetchWithCache` (key `contract-alerts`), a guard that rejects the whole answer when any contract is outside the contract, the filter to `NOTICE_OVERDUE` and `NOTIFY_BY`, the order (overdue first, most late on top, then by days to the deadline) and the alert count as an external store read by `useAlertCount()`; the count is set by every successful read and cleared on `onSignedOut` and `onSessionRejected`.
- `src/shared/hooks/use-session-query.ts`: the session-bound query generalised from the S3-06 hook — loading, failed, ready (fresh or offline copy, refreshing, refresh error), retry, refresh joining simultaneous requests, quiet refresh on focus, `401` reported as a rejected session, the last ready state kept per key for the session and forgotten when it ends. It loads on mount and on the new "session started" signal, ignoring that signal when it already read with the same credential (no double request on restore). The churn-risk hook moved onto it in the batch's Refactor.
- `src/services/session/signed-in.ts`: `announceSignedIn()` / `onSignedIn()` on `createSignal`; the auth feature announces it whenever the session becomes signed in (sign-in or restore, verified or not).
- Feature `src/features/alerts`: screen with summary, groups with coloured dot and count, cards (`PressableScale`), skeleton loading, state cards, offline and refresh-failure notice, "Atualizar avisos" header action, the contract sheet and the "Pedidos no financeiro" block.
- Shared building blocks: `BottomSheet` and `SheetRow` (dimmed backdrop, drag to close, "Fechar", tap outside, back and Esc through `onRequestClose`, focus on the title on native, own `ThemeScope`, no slide with reduced motion), `Skeleton`, `PressableScale`, icons, and `src/shared/utils/format.ts` (`formatCalendarDate`, `formatFetchedAt`, `formatMoney`).
- Test helper `test/signed-in-app.tsx`: `/api/v1/contracts` answers `[]` by default, so the tests of other areas are not disturbed by the Avisos tab reading at sign-in.

## Resulting behavior

- After signing in or restoring a session (verified or offline), the "Avisos" tab shows the number of contracts that ask for action, without visiting it; its accessible name is "Avisos (n)"; no badge when there are none.
- Avisos shows "n contratos pedem ação", then "Prazo de aviso vencido" and "Avisar até a data limite" with their counts; each card shows the contract, customer, the deadline ("Avisar até dd/MM/yyyy" for `NOTIFY_BY`, per RN-11; "Data limite dd/MM/yyyy" when overdue) and "Venceu há n dias", "Vence hoje" or "Faltam n dias".
- A card opens the contract sheet with kind, deadline, end of term, notice period, auto-renewal and amendment.
- Loading, empty ("Nenhum contrato pede aviso agora."), error with "Tentar novamente", refresh by pull or header action, quiet refresh when the tab returns, offline copy with "Não foi possível atualizar agora. Mostrando dados de <dd/MM/yyyy às HH:mm>", a failed refresh that keeps the fetch time next to its reason, and `401` leading to the expired-session sign-in with the badge cleared.
- "Pedidos no financeiro" always states that the portal does not provide the information yet.

## Impact

- **Native build:** not required; JavaScript only.
- **API:** reads `GET /api/v1/contracts` (manager guard, already on the backend's `develop`). There is no endpoint for orders waiting in finance: US-017's second half depends on the backend.
- **Navigation:** new tab and route `/alerts`; back from Avisos shows Início. Reloading on web asks for sign-in (session in memory) and lands on Início.
- **Requests:** one more request at every sign-in (the badge), even when Avisos is never opened.
- **Platforms:** web checked by hand; Android pending (see Validations); iOS not verifiable locally.
- **Risks:** a future tab that keeps session data must clear it on `onSignedOut` (ADR-0002) — `useSessionQuery` does it for every tab that uses it.

## Validations executed

- Red (batch, João's approval of the proposals): 41 new or updated tests of this change failing on the assertion (alerts spec, `app-frame` delta, the signal and `useSessionQuery`); then Green with João's go-ahead; then Refactor.
- Test written first during Green: "Avisos badge on a session restored without connectivity" and "does not repeat the request when the session that was already read is announced".
- `pnpm verify` → typecheck, lint, 254 tests in 32 suites, tooling tests, `openspec validate --all --strict` (8 passed), skills check: all passed.
- `pnpm test:coverage` → 95.27% statements, 89.22% branches, 95.39% functions, 97.3% lines.
- `pnpm build` (with `EXPO_PUBLIC_API_URL` set; the worktree has no `.env`) → exported Android, iOS and web, `/alerts` included.
- Manual check on web against the simulated portal API (port 3007, no real backend), 390 and 1280 px, light and dark: badge "4" right after sign-in, order and text of the cards, contract sheet closing with Esc, 600-point column at 1280 px.
- axe WCAG 2.1 AA on web, Avisos and the contract sheet in both themes: no violation besides the known react-native-web `label-content-name-mismatch` on the avatar and on the tab whose label carries the badge.
- Pending: manual check on Android (Samsung A34) — sheet drag, pull-to-refresh, badge pulse.

## Related artifacts

- Proposal, specs, design and tasks: `openspec/changes/contract-alerts/`.
- ADR: `docs/adr/0003-session-bound-tab-data.md`.
- Frame: `docs/changes/redesign-app-frame.md`, ADR-0002.

## Usage

A new tab that reads session data calls `useSessionQuery(key, request, failure)` from `@/shared/hooks`, with a request that goes through `fetchWithCache`; it gets loading, offline, refresh, `401` and sign-out handling for free. To be ready at sign-in without a visit, its `Tabs.Screen` sets `lazy: false`.

## Implementation notes

- Unknown `status.kind` values, a date not in `YYYY-MM-DD` or a missing field reject the whole answer (never a partial list), as the churn-risk list does.
- The badge follows an offline copy too; the Avisos screen shows the same copy with its fetch time.
- Under Jest the badge's pulse and the sheet's drag are not asserted (motion); they are checked by hand.

- Follow-up adjustments after the batch, kept as their own commits: pull to refresh with the plug (`pull-refresh.tsx`, a pan gesture so the list keeps scrolling) in `30bba2a`, `ca1d218` and `1f17457`, and the plain plug ring (`plug-spinner.tsx`) in `80140c4`.
- After the review on the A34 the card shows the contract number alone, never cut, while the accessible name keeps "Contrato <number>" (`500c5fa` test, `c29b68d` fix).
