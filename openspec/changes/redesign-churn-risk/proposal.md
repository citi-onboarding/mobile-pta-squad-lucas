## Why

The churn-risk list of S3-06 is a plain column of rows: the manager cannot narrow it to the customers at high risk, and the portal already holds facts about each customer (code, segment, 12-month revenue, last contact) that the app never shows, so deciding whom to call still requires the web portal. On web, axe also reports the list as a scrollable region that the keyboard cannot reach (`scrollable-region-focusable`), inherited from S3-06.

## What Changes

- A band filter above the list — "Todos", "Alto" and "Médio", each with its count — that stays in view while the list scrolls. It keeps its choice when the list is refreshed and when the tab returns to view.
- Denser cards: a side stripe in the band's colour, "Risco alto" in red and "Risco médio" in amber (always named in text), the figure in the reason stressed in bold, and seller, last purchase and a different calculation date on one line. These are visual, not requirements.
- Each card becomes a button that opens the customer's detail sheet: band and reason, code and segment below the name, seller, last purchase, 12-month revenue, last contact (date and who recorded it) and the calculation date. The churn probability is never shown.
- The service also reads `customerCode`, `segment`, `revenue12mCents` and `contact` from `GET /api/v1/churn-risk`, leniently: a missing or odd extra field leaves its line out of the sheet instead of failing the list. The guard on the fields S3-06 already requires stays as it is.
- Money in the sheet reads in reais with cents (`R$ 1.234,56`, RN-13); the offline notice uses the PRD text with date and time, and a failed refresh shows its reason and the fetch date and time.
- The cards are focusable, so the list is no longer a scrollable region without focusable content on web.
- JavaScript only: no new dependency, no `app.json` or config-plugin change, no permission.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `churn-risk`: adds "Band filter" and "Customer detail"; modifies "Refreshing the list" (a failed refresh keeps the fetch date and time next to its reason) and "Churn-risk list without connectivity" (the PRD text "Não foi possível atualizar agora. Mostrando dados de dd/MM/yyyy às HH:mm").

## Impact

- Navigation: none; the Risco tab and its header action stay as they are.
- Code: `src/features/churn-risk` (list, row, detail sheet, types, service, messages); `SegmentedControl` in `src/shared/components`; uses the `BottomSheet`, `SheetRow` and formatters brought by `contract-alerts`.
- API: reads four more fields of `GET /api/v1/churn-risk` (already in the backend contract of S3-01); `probability` is ignored. No backend change.
- Environment: none.
- Security and privacy: the sheet shows only what the portal returns for the manager; the cached list already holds the whole answer and is removed on sign-out (offline-data).
- Accessibility: the filter is a tab list with the selected state and the count in each name ("Alto: 3"); bands are named in text; each card is a button with a hint; the sheet's title takes focus on native; axe `scrollable-region-focusable` goes away.
- Tests: new tests in `src/features/churn-risk/__tests__/`; the existing S3-06 list tests stay and may need to open a card where they read a row.
- Documentation: `docs/changes/redesign-churn-risk.md`; no ADR expected (local, reversible).

### Out of scope

- Churn probability in any screen.
- Outreach actions (`POST` / `DELETE .../contacted`), which stay on the web portal.
- Sorting other than the server's order, and searching by name.
- Opening the list already filtered from Início (S3-03).
