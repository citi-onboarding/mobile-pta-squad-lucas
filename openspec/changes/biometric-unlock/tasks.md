The Red, Green and Refactor phases of this change run on their own, under João's delegation of 2026-12-11 (accept the recommended options and advance every TDD transition; no push, no pull request, no archiving).

## 1. SDD

- [x] 1.1 Read the `auth` capability, the preview of the unlock and the handoff; record scope, non-goals and the native build in `proposal.md`
- [x] 1.2 Write the `auth` delta (two modified and five added requirements) with testable scenarios
- [x] 1.3 Record the lock state, the check behind the lock, "Sair" that locks, the preference, the dependency and the test strategy in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate biometric-unlock --strict`
- [x] 1.5 Obtain approval of the planning artifacts (João, 2026-12-11, by delegation)

- [x] 1.6 Fold the security review into the plan (2026-12-11): the gate for every tab, Início not lazy, the generation counter and the hint on "Sair" (`proposal.md`, `design.md`, the delta's two new requirements)

## 2. Red

- [x] 2.1 Developer writes the tests through the real routes for every scenario of the delta: the switch (offer, web, on, cancel, failure, off, the choice kept, the icon in both themes), the lock screen (content, accepted, cancelled, failed, the phone's PIN, refused, a fingerprint after a refusal, role changed, server unreachable, no ready reader, unlock off), the lock after the background, "Sair" and "Entrar com outra conta", the connection from the lock screen and the Face ID text
- [x] 2.2 Run the narrowest commands against the code without the unlock and confirm every new test fails on its assertion
- [x] 2.3 Obtain confirmation before Green (João, by delegation)

- [x] 2.4 Red for the gate (`session-gate.test.tsx`): a lock from Risco, a cold link into Risco, a retry pending across "Sair" and the hint on "Sair"; every one fails on its assertion against `cab1aa0`

## 3. Green

- [x] 3.1 Bring in the reader service, the device preference, the lock state with the relock and "Sair" that locks, the lock card, the switch row and the shared switch track, with `expo-local-authentication` and the Face ID text
- [x] 3.2 Remove the preview's debug logs from the session hook
- [x] 3.3 Rerun the tests of this change and the full suite
- [x] 3.4 Obtain confirmation before Refactor (João, by delegation)

- [x] 3.5 Publish the gate from the session hook, make the frame obey it, make Início not lazy, bump the generation on every lock and add the hint on "Sair"; the new tests and the full suite pass

## 4. Refactor

- [x] 4.1 Simplify the session hook and the lock card without changing behavior, or record why none is needed; the same tests stay green

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test:tooling`, `pnpm skills:check`, `pnpm spec:validate`, `pnpm exec jest --maxWorkers=2 --coverage`, `pnpm run doctor` and `pnpm build`
- [ ] 5.2 Check by hand on the Samsung A34: the reader sheet, the PIN alternative, the lock after 30 seconds, "Sair" that ends the session with the unlock on, the privacy cover in the app switcher, "Entrar com outra conta", the first frames of the scene on the lock screen, the white icon in the dark theme, and the iOS Face ID prompt (João)
- [x] 5.3 Write `docs/changes/biometric-unlock.md` from `docs/templates/change.md` and index it
- [x] 5.4 Write ADR-0006 for the fingerprint unlock and index it
- [ ] 5.5 Obtain explicit confirmation immediately before archiving

## 6. Review of PR #13 (2026-12-11)

- [x] 6.1 F-01: "Sair" always ends the session (Lucas's decision); the lock after the background checks the session with the server again; the hint on "Sair" is removed from the spec (spec, design, ADR-0006, tests first)
- [x] 6.2 F-02: privacy cover as soon as the app leaves the foreground with the unlock on, with the choice kept in memory (spec and tests first)
- [x] 6.3 F-13: the switch moves only after the choice is saved; a failed save keeps it and says "Não foi possível salvar a escolha." (spec and tests first)
- [x] 6.4 Remove the dead `locksOnExit` state and the `onLocksOnExitChange` prop from `profile-menu.tsx` and `BiometricRow` (the hint is already gone)
