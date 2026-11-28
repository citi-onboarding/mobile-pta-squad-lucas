## 1. SDD

- [x] 1.1 Record the review findings and João's decisions in `proposal.md` and `design.md`
- [x] 1.2 Write the `auth` and `offline-data` delta specs
- [x] 1.3 Run `pnpm exec openspec validate s1-05-session-hardening --strict`
- [x] 1.4 Obtain explicit approval of the planning artifacts before Red (João, 2026-11-28)

## 2. Red

- [x] 2.1 Developer writes tests for every scenario of both delta specs; add signature-only placeholders if needed — no placeholder needed
- [x] 2.2 Run the narrowest command and confirm every new test fails on its assertion — 9 failed; "stores the copy of a query started after the removal" already passes and is regression coverage; the storage-failure tests also report the escaped storage error
- [x] 2.3 Obtain explicit confirmation before Green (João, 2026-11-28)

## 3. Green

- [x] 3.1 Implement D1 to D4 and rerun the tests
- [x] 3.2 Obtain explicit confirmation before Refactor (João, 2026-11-28)

## 4. Refactor

- [x] 4.1 Refactor or record why none is needed; rerun the tests — single `rejectSession` for the three places that end a session the app will not keep

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage` and `pnpm build`
- [x] 5.2 Write `docs/changes/s1-05-session-hardening.md` and update the offline-data change summary (review finding 4)
- [x] 5.3 Evaluate whether an ADR is needed
- [x] 5.4 Obtain explicit confirmation immediately before archiving (João, 2026-11-28)
