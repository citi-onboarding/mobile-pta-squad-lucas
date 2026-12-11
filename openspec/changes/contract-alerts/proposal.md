## Why

US-017 asks the manager to be warned about contracts whose notice deadline has passed or is close, and about orders waiting too long in finance. The portal backend already classifies every contract (`GET /api/v1/contracts`, `status.kind` and `daysUntilDeadline`) and the web portal shows the banner, but the manager app has no place for it: the signed-in frame (`app-frame`) has only Início and Risco. The manager needs to see, from the phone and without opening a screen first, how many contracts ask for action, and the details of each one.

## What Changes

- A third tab, "Avisos", after "Início" and "Risco", with the header title "Avisos" and an "Atualizar avisos" header action.
- Avisos reads `GET /api/v1/contracts` and shows only the contracts that ask for action: `NOTICE_OVERDUE` ("Prazo de aviso vencido") first, most late on top, then `NOTIFY_BY` ("Avisar até a data limite") by days to the deadline. Each card shows the customer, the contract number, the deadline ("Avisar até dd/MM/yyyy" for `NOTIFY_BY`, per RN-11; "Data limite dd/MM/yyyy" when overdue) and the relative time ("Venceu há 3 dias", "Vence hoje", "Faltam 12 dias"); a summary line counts them. Nothing is recalculated on the device: the classification and the day count are the backend's, as on the web banner.
- Loading, empty, error, refresh (pull, header action and a quiet refresh when the tab returns to view) and offline states follow the churn-risk list; the offline copy shows "Não foi possível atualizar agora. Mostrando dados de <dd/MM/yyyy às HH:mm>" (PRD text), and a failed refresh keeps the fetch time next to its reason.
- A tapped contract opens a detail sheet: deadline, end of term, notice period, auto-renewal and amendment. The sheet closes by dragging it down, "Fechar", a tap outside it, the system back action and Esc on web.
- A "Pedidos no financeiro" block states that the information is not available yet: the portal does not tell how long each order has been in finance. The backend dependency is declared in the pull request.
- The Avisos tab shows a badge with the number of contracts that ask for action as soon as the manager signs in or a session is restored, without visiting Avisos; it is cleared when the session ends or is rejected.
- A new "session started" signal lets a tab that was mounted before signing in read its data once the session exists.
- Shared building blocks for the detail sheets of this change and of `redesign-churn-risk`: a bottom sheet with its rows, a skeleton for loading, more icons, date and day formatters, and a session-bound query (loading, ready, failed, quiet refresh, offline copy, simultaneous refreshes joined into one request) generalised from the churn-risk hook.
- JavaScript only: no new dependency, no `app.json` or config-plugin change, no permission.

## Capabilities

### New Capabilities

- `alerts`: contract alerts of US-017 — the Avisos tab content, its states, the contract detail, the tab badge and the unavailable orders-in-finance block.

### Modified Capabilities

- `app-frame`: "Tabs of the signed-in app" gains the "Avisos" tab; "Frame header" gains the "Avisos" title and its action.

## Impact

- Navigation: new route `src/app/alerts.tsx` (tab "Avisos", `/alerts`), mounted with the app (`lazy: false`) so the badge is ready after signing in; back from Avisos shows Início (`backBehavior="firstRoute"`, already in place). No deep link changes.
- Code: new feature `src/features/alerts`; contract-alert rules, the alert count and the cached request in `src/shared/contract-alerts` (the tab bar reads the count, and Início links to the tab — R2, R4); `src/shared/hooks/use-session-query.ts`; `BottomSheet`, `SheetRow`, `Skeleton`, more icons in `src/shared/components`; `src/shared/utils/format.ts`; `announceSignedIn` / `onSignedIn` in `src/services/session`; the frame's tab bar draws the badge.
- API: reads `GET /api/v1/contracts` (manager guard, already on `develop` of the backend); fields `id`, `number`, `customer.{code,name}`, `endDate`, `noticeDays`, `noticeDeadline`, `autoRenew`, `hasAmendment`, `status.kind`, `daysUntilDeadline`. No backend change. There is no endpoint for orders waiting in finance.
- Environment: none.
- Security and privacy: contract and customer data come only from the portal backend with the session credential; the cached copy is removed on sign-out and on a rejected session (offline-data).
- Accessibility: each alert kind is named in text, never by colour alone; each card is a button whose name holds all its visible text; the badge count is part of the tab's accessible name; the sheet's title takes focus on native; the off-screen Avisos tab is inert on web (already in the frame).
- Tests: tab list and header tests of `app-frame` grow the third tab; new tests under `src/features/alerts/__tests__`, `src/shared/contract-alerts` and `src/services/session/__tests__`.
- Documentation: `docs/changes/contract-alerts.md`; ADR candidate for the shared contract-alert rules and the session-bound query, evaluated at close.

### Out of scope

- A backend endpoint for orders waiting in finance, and any figure about them.
- Contracts that are `EXPIRED` or `ON_TRACK`, editing or registering contracts, and contract PDFs.
- Push notifications for new alerts.
- A shortcut from Início to Avisos (the planned `transition-home` change was dropped; the badge on the Avisos tab is the way in).
