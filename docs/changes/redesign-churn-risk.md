---
change_id: redesign-churn-risk
date: 2026-12-09
status: in-progress
owners: [João]
tags: [mobile, churn-risk, redesign, accessibility]
related_adrs: []
openspec_change: openspec/changes/redesign-churn-risk/
---

# Churn-risk list with band filter and customer detail

## Objective

Let the manager narrow the churn-risk list to a band and see, for each customer, the facts the portal already has (code, segment, 12-month revenue, last contact), so deciding whom to call no longer needs the web portal.

## Change made

- Service and types (`get-churn-risk.ts`, `types.ts`): besides the S3-06 fields, the answer's `customerCode`, `segment`, `revenue12mCents` and `contact.{contactedAt, recordedBy.name}` are read into `detail`, each `null` when missing or of another type; the S3-06 guard is unchanged and `probability` is ignored.
- List (`churn-risk-list.tsx`): a `ScrollView` of pressable cards under a band filter (`SegmentedControl` in `src/shared/components`: tab list, sliding marker, counts) that stays above the list; the filter change fades the list out in 90 ms and in rising 8 px, at once with reduced motion; the filter returns to "Todos" and the sheet closes when the session ends.
- Card (`risk-row.tsx`, `PressableScale`): side stripe and band name in the band's colour, the figure of the reason in bold (`Reason`), seller, last purchase and a different calculation date on one line; the accessible name holds all its visible text and the hint says it opens the details.
- Detail (`risk-detail-sheet.tsx`, shared `BottomSheet`): band and reason, code and segment below the name, seller, last purchase, 12-month revenue, last contact and calculation date; rows whose field is absent are left out or show the absence.
- The hook moved onto `useSessionQuery` (ADR-0003) in the batch's Refactor; `utils/format-dates.ts` keeps only `formatDate` and reuses the shared formatters.

## Resulting behavior

- The filter shows "Todos", "Alto" and "Médio" with their counts; choosing a band shows only it, in the server's order; the choice survives refreshes and tab changes and resets to "Todos" in a new session; a band without customers says "Nenhum cliente em risco alto." or "… médio."; no filter while loading, on error or with no customer at risk.
- A card opens the customer sheet; "Fechar", tap outside, back, Esc (web) and drag close it, leaving the list, filter and scroll as they were.
- No churn probability anywhere.
- Review fixes (PR #13): the 12-month revenue reads in reais with cents (`R$ 184.320,50`, RN-13); offline, the list shows "Não foi possível atualizar agora. Mostrando dados de dd/MM/yyyy às HH:mm" (PRD text); a failed refresh shows its reason followed by "Mostrando dados de dd/MM/yyyy às HH:mm".
- On web the list's cards are focusable, so axe no longer reports `scrollable-region-focusable`.

## Impact

- **Native build:** not required; JavaScript only.
- **API:** reads four more fields of `GET /api/v1/churn-risk`; an older backend without them still shows the list (the sheet shows absences).
- **Navigation:** none.
- **Performance:** the list is no longer virtualised; it holds only the high and medium customers of one distributor (tens of rows).
- **Platforms:** web checked by hand; Android pending; iOS not verifiable locally.

## Validations executed

- Red (batch): 17 new tests, 14 failing on the assertion and 3 negative guards ("no filter while loading / on error / without customers") passing as expected; Green with João's go-ahead.
- Tests written first after Red: "starts on Todos again after signing out and in" (failed on `not selected`, then passed) and, during the manual check, "names each card with all its visible text" (failed with the old name, passed after the fix; spec scenario "Card name holds its visible text" added first).
- `pnpm verify` → typecheck, lint, 254 tests, `openspec validate --all --strict` (8 passed): all passed. `pnpm test:coverage` → 97.3% lines overall. `pnpm build` → exported.
- Manual check on web against the simulated portal API, 390 and 1280 px, light and dark: filter counts, card stripe and bold figure, customer sheet with all rows, Esc closing it and the focus returning to the card.
- axe WCAG 2.1 AA on web in both themes: the cards' `label-content-name-mismatch` found during the check was fixed (name now holds the seller and dates); what remains are the known react-native-web artifacts on the filter's options (label drawn twice) and the avatar.
- Pending: manual check on Android (Samsung A34) — filter motion, sheet drag.

## Related artifacts

- Proposal, specs, design and tasks: `openspec/changes/redesign-churn-risk/`.
- ADR: not applicable — the filter, the sheet and the lenient extra fields are local to the feature and reversible without a real trade-off. The shared query it moved onto is ADR-0003 (from `contract-alerts`).
- Previous change: `docs/changes/s3-06-churn-risk.md`.

## Usage

Not applicable: the list is reached from the Risco tab or the Início shortcut.

## Implementation notes

- The figure in the reason is found by a pattern over free text ("84 dias", "62% menos", "3 títulos vencidos"); when nothing matches the reason shows unstressed.
- A copy cached before this change has no `detail`; the sheet shows absences until the next successful read.
- `docs/changes/s3-06-churn-risk.md` now points to the archived S3-06 change.

- Follow-up adjustments after the batch, kept as their own commits: the list uses the plug pull to refresh of `contract-alerts` (`30bba2a`, `ca1d218`, `1f17457`).
