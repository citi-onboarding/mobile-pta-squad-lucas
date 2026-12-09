---
change_id: s3-03-app-home-numbers
date: 2026-12-08
status: in-progress
owners: [Gabriel Stamford]
tags: [mobile, summary, offline-data, rn-14]
related_adrs: []
openspec_change: openspec/changes/s3-03-app-home-numbers/
---

# Manager home screen weekly summary

## Objective

Show weekly revenue, the previous-week comparison, overdue customers and balances, churn-risk counts, and seller revenue on the manager's mobile home screen (`F16`). Support native pull-to-refresh and offline viewing.

## Change made

- Added the `summary` feature and composed it with the signed-in screen in `src/app/index.tsx`. The features exchange content and refresh controls through the `renderHome` slot.
- Styled the fixed DistriLux header, bottom navigation, and summary cards with the portal's brand colors in `src/styles/tokens.json`.
- Loaded current indicators from the manager-only `/api/v1/dashboard/summary` endpoint and historical revenue from `/api/v1/dashboard/weekly-revenue?weekStart=YYYY-MM-DD`. Both requests use the portal HTTP client and `fetchWithCache`. Each historical week has its own cache entry. Each body is checked against the contract before it is cached; a body outside it is a failed load.

## Resulting behavior

- The app opens on the current week and shows the comparison, overdue and churn-risk indicators, and seller totals. The week controls load historical revenue and identify overdue and churn risk as current indicators.
- The header and bottom bar stay visible while scrolling. `Início` restores the current week, `Risco` opens `/churn-risk`, `Avisos` appears as unavailable pending its dedicated screen, and `Sair` ends the session.
- Pull down from the top of the native screen or tap `Atualizar` to refresh through the portal. The selected historical week refreshes alongside the current snapshot.
- A connectivity failure shows the selected week's saved data and retrieval time when available, with the day when the data is not from today. A missing snapshot shows a retry action. A `401` from either endpoint ends the session and clears cached data.

## Impact

- The home screen uses the existing route and depends on the companion backend change for the summary endpoint. Historical lookups follow the existing weekly-revenue contract.
- The change can ship as a JavaScript update. It reuses the installed native refresh control and the existing environment variables.
- ADR evaluation. The composition and cache keys are local to this screen and use the established session, HTTP, and storage boundaries. No new ADR is needed.

## Validations executed

- Prototype refinements, Red. `pnpm exec jest --runInBand src/features/summary/__tests__/summary-section.test.tsx -t 'Prototype refinements' --testTimeout=45000` reported four expected assertion failures for the missing week controls, native refresh control, and brand mark.
- Prototype refinements, Green and Refactor. The same command reported `1 passed` suite and `4 passed` tests on both runs.
- `pnpm format:check` reported `All matched files use Prettier code style!`.
- `pnpm verify` passed type checking and ESLint, then reported `16 passed` Jest suites, `122 passed` Jest tests, `18` tooling tests passed, and `3 passed` OpenSpec items. The skill consistency checks passed.
- `pnpm test:coverage` reported `122 passed` tests with 95.05% statement, 89.84% branch, 94.64% function, and 98.82% line coverage. Jest emitted a worker teardown warning in both full-suite runs and returned a successful result.
- `pnpm exec expo export --output-dir .expo/s3-03-verify` exported bundles for Android, iOS, and web and rendered three static web routes.
- Chromium with a fixture API passed layout checks at 345 × 600 and 390 × 780, including fixed navigation, historical week selection, explicit refresh, offline cache fallback, and sign-out.

## Related artifacts

- [Proposal](../../openspec/changes/s3-03-app-home-numbers/proposal.md)
- [Specification](../../openspec/changes/s3-03-app-home-numbers/specs/summary/spec.md)
- [Design](../../openspec/changes/s3-03-app-home-numbers/design.md)
- [Tasks](../../openspec/changes/s3-03-app-home-numbers/tasks.md)

## Usage

Set `EXPO_PUBLIC_API_URL` to `http://10.0.2.2:3001` for the standard Android emulator, `http://localhost:3001` for a browser on the backend host, or the backend host's LAN address for a physical device. Run `pnpm android` or `pnpm web` with the portal backend running and sign in with a `MANAGER` account.

On Android, scroll to the top and pull down. Check that the loading indicator and the timestamp reflect the refresh. After a successful refresh, turn on airplane mode and repeat to check the timestamp and saved snapshot.

## Implementation notes

The native gesture uses `RefreshControl`. Jest exercises its callback and the resulting portal request. The physical gesture still requires a run on an Android device or emulator.
