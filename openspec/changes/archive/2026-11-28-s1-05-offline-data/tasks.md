## 1. SDD

- [x] 1.1 Read US-016, the S1-05 card and the decisions recorded with João; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `offline-data` delta spec with testable scenarios
- [x] 1.3 Record contract, storage, clearing and time decisions in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate s1-05-offline-data --strict`
- [x] 1.5 Obtain explicit approval of the planning artifacts before Red (João, 2026-11-28)
- [x] 1.6 Start only after change `s1-05-manager-app-access` finished its Cycle 3

## 2. Cycle 1 — cached query (spec: Fresh data with connectivity, Last copy without connectivity, Server answers are never masked)

- [x] 2.1 Install `@react-native-async-storage/async-storage` with `pnpm exec expo install`, pinned exactly; register its official Jest mock in `test/setup.ts`; run `pnpm run doctor` Note: doctor gave 20/21 only because of Expo SDK patch versions published afterwards; upgrading them is outside F16 by João's decision (separate chore PR).
- [x] 2.2 Red: developer writes `src/shared/utils/__tests__/fetch-with-cache.test.ts` and `src/services/storage/__tests__/` covering every scenario of the three requirements, with `fetch` faked by `@test/mocks/http` and the time set by fake timers; add signature-only placeholders
- [x] 2.3 Run the narrowest commands and confirm every new test fails on its assertion
- [x] 2.4 Obtain explicit confirmation before Green (João, 2026-11-28)
- [x] 2.5 Green: implement `cache-storage` and `fetchWithCache`; rerun the tests
- [x] 2.6 Obtain explicit confirmation before Refactor (João, 2026-11-28)
- [x] 2.7 Refactor or record why none is needed; rerun the tests — not needed (João, 2026-11-28): `fetchWithCache` is about 15 lines and `cache-storage` changes again in Cycle 2; a stricter guard for stored `data` would add nothing, since the value comes from the function's own write

## 3. Cycle 2 — removal when the session ends (spec: Cached data ends with the session)

- [x] 3.1 Red: developer adds tests for selective clearing in `src/services/storage/__tests__/` and, in `src/features/auth/__tests__/`, for copies removed on sign-out (also without connectivity), on `401` restore and on refused role
- [x] 3.2 Run the narrowest commands and confirm every new test fails on its assertion
- [x] 3.3 Obtain explicit confirmation before Green (João, 2026-11-28)
- [x] 3.4 Green: implement `clearCachedData` and call it from the three session-ending paths of `useManagerSession`; rerun the tests
- [x] 3.5 Obtain explicit confirmation before Refactor (João, 2026-11-28)
- [x] 3.6 Refactor or record why none is needed; rerun the tests Done: `sessionStore.clear()` and the cache discard now live in one `endLocalSession()` used by every session-ending path.

## 4. Consolidation

- [x] 4.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm run doctor`
- [x] 4.2 Write `docs/changes/s1-05-offline-data.md` from `docs/templates/change.md`, declaring the new native build
- [x] 4.3 Evaluate whether an ADR is needed (storage boundary and fallback rule)
- [x] 4.4 Obtain explicit confirmation immediately before archiving (João, 2026-11-28)
