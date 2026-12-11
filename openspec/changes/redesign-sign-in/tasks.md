The Red, Green and Refactor phases of this change run on their own, under João's delegation of 2026-12-11 (accept the recommended options and advance every TDD transition; no push, no pull request, no archiving).

## 1. SDD

- [x] 1.1 Read the `auth` capability, the preview of the scene and the sign-in handoff; record scope, non-goals and the native build in `proposal.md`
- [x] 1.2 Write the `auth` delta (one modified and eight added requirements) with testable scenarios
- [x] 1.3 Record the scene, the guarantees of the destination, the overlay, the early build and the test strategy in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate redesign-sign-in --strict`
- [x] 1.5 Obtain approval of the planning artifacts (João, 2026-12-11, by delegation)

## 2. Red

- [x] 2.1 Developer writes the tests through the real routes for every scenario of the delta: the form and the hidden scene, password visibility, keyboard and autofill, the connection (timeline, flash, vibration, failing frame, stopped loop, no context, reduced motion, refused sign-in), the tilt, the card background, the status bar icons, the web page and the iOS usage text; and the edges of the pulse in the scene
- [x] 2.2 Run the narrowest commands against the previous sign-in and confirm every new test fails on its assertion
- [x] 2.3 Obtain confirmation before Green (João, by delegation)

## 3. Green

- [x] 3.1 Bring in the scene, the connection flash, the sign-in card, the overlay, the status icons and the page shell, with the dependencies and the `app.json` usage text
- [x] 3.2 Remove the preview's logs and measurement code from the scene; skip the early build when a session is stored
- [x] 3.3 Rerun the tests of this change and the full suite
- [x] 3.4 Obtain confirmation before Refactor (João, by delegation)

## 4. Refactor

- [x] 4.1 Simplify the scene's pulse and callbacks without changing behavior, or record why none is needed; the same tests stay green

## 5. Consolidation

- [ ] 5.1 Run `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test:tooling`, `pnpm skills:check`, `pnpm spec:validate`, `pnpm exec jest --maxWorkers=2 --coverage`, `pnpm run doctor` and `pnpm build`
- [ ] 5.2 Check by hand on web (Chromium with software WebGL) and on the Samsung A34: frame rate (50 to 60 fps), the tilt, the vibrations, a refused sign-in, the flash over the frame, the status bar icons and the iOS motion prompt (João)
- [ ] 5.3 Write `docs/changes/redesign-sign-in.md` from `docs/templates/change.md` and index it
- [ ] 5.4 Write ADR-0005 for the 3D scene and index it
- [ ] 5.5 Obtain explicit confirmation immediately before archiving
