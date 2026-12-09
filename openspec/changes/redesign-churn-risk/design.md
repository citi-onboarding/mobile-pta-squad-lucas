## Context

The churn-risk feature of S3-06 renders a `FlatList` of rows inside the Risco tab of the frame (`redesign-app-frame`). Its service validates the fields S3-06 requires and drops the rest of each item. `contract-alerts` brings a shared `BottomSheet`, `SheetRow`, money and date formatters and `useSessionQuery`; this change uses the first three. The preview (`.design-mobile`, accepted on 2026-12-09) is the visual reference.

## Goals / Non-Goals

**Goals:**

- Filter and detail without a new request: both work on the list already received.
- The new fields never weaken the S3-06 guard: a list that was valid stays valid.

**Non-Goals:**

- Moving the hook onto `useSessionQuery` (done in the batch's Refactor, under `contract-alerts`).
- Animating the list's reorder with Reanimated layout animations (they slid twice on web in the preview).

## Decisions

### Extra fields read leniently, apart from the guard

The service keeps its guard on the S3-06 fields and reads `customerCode`, `segment`, `revenue12mCents` and `contact.{contactedAt, recordedBy.name}` into a `detail` object, each one `null` when missing or of another type. A copy cached before this change has no `detail`; the sheet treats it as all `null`.

- Rejected: adding the four fields to the guard (an older backend or one odd field would turn the whole list into an error for lines that are only in the sheet).

### Filter as a shared `SegmentedControl`

`SegmentedControl` in `src/shared/components` (tab list, sliding marker, counts, haptic select, no movement with reduced motion). The filter state lives in the list screen, so it survives refreshes and tab changes (the tab stays mounted) and resets with the session.

- Rejected: filtering on the server (`?band=`): the endpoint has no such parameter and the list is small.

### Filter change motion

The list on screen fades out in 90 ms and the filtered one rises 8 px while fading in; with reduced motion it changes in the same render. Durations come from `src/shared/motion`.

### `ScrollView` with focusable cards

The list becomes a `ScrollView` of pressable cards. With focusable content inside, the scrollable region is reachable by keyboard and axe `scrollable-region-focusable` no longer applies.

- Trade-off: no virtualisation. Accepted: the list holds only the high and medium customers of one distributor (tens of rows).

## Risks / Trade-offs

- [The reason's figure is found by a pattern over free text ("84 dias", "62% menos")] → when nothing matches, the reason shows unstressed; the text never changes.
- [Cached copies from before this change lack the new fields] → the sheet shows absences until the next successful read.

## Migration Plan

JavaScript only. Rollback is reverting the change; cached copies stay readable by both versions.
