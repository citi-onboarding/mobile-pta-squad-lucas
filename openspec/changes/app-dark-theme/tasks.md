The Red, Green and Refactor phases ran as one batch with `contract-alerts` and `redesign-churn-risk` (João, 2026-12-09 (`transition-home` was dropped on 2026-12-10; the Início of the frame is the `redesign-home` change)): one approval for the proposals, then one Red, one Green and one Refactor covering all of them, each with its own confirmation. Consolidation and archiving stay per change.

## 1. SDD

- [x] 1.1 Read the redesign task spec, the `app-frame` spec, `theme.tsx` and the tokens, and the preview; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `app-frame` delta (profile card with the switch, dark theme) with testable scenarios
- [x] 1.3 Record the provider, the preference, the light sign-in, the portals and how tests observe the theme in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate app-dark-theme --strict`
- [x] 1.5 Obtain explicit approval of the planning artifacts of the batch before Red (João, 2026-12-09)

## 2. Red (batch)

- [x] 2.1 Developer writes tests through the real routes for every scenario of "Dark theme" (first use, switching on Risco with the card open, choice kept on reopening, sign-in light after signing out, write refused, read refused) and the updated "Opening the profile"; the storage failures are faked at AsyncStorage (`test/setup.ts`), never in the unit under test (Done: 6 new tests in `dark-theme.test.tsx` and the updated profile-card test; observable: switch checked state and the themed `boxShadow` of the tab bar and the profile card)
- [x] 2.2 Run the narrowest commands and confirm every new test fails on its assertion (Done: all 7 fail on the assertion (switch not found))
- [x] 2.3 Obtain explicit confirmation before Green (João, 2026-12-09)

## 3. Green (batch)

- [x] 3.1 `src/services/storage/theme-preference.ts`; `ThemeProvider` with the stored choice and `toggle` (Done: `theme-preference.ts`; `ThemeProvider` with `toggle`)
- [x] 3.2 `theme-toggle.tsx` (`DarkModeRow`, `ThemeBulb`) in the profile card; light scope on the sign-in and the session check (Done: `DarkModeRow` and `ThemeBulb` in `theme-toggle.tsx`; light scope outside the frame; visual parity with the accepted preview: pressable cards, skeletons, state cards, badge pulse)
- [x] 3.3 Rerun the tests of this change and the full suite (Done: full suite 252 passed)
- [x] 3.4 Obtain explicit confirmation before Refactor (main session, under João's delegation, 2026-12-09)

## 4. Refactor (batch)

- [x] 4.1 Refactor or record why none is needed; rerun the tests (Not needed: no structural change beyond what Green left; tests rerun green)

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage` and `pnpm build` Done: format, verify (254 tests, OpenSpec 8/8), coverage 97.3% lines, build exported (with `EXPO_PUBLIC_API_URL` set)
- [ ] 5.2 Check by hand on web at 390 px and 1280 px and on Android (Samsung A34): every tab and sheet in dark, the card staying open on switching, cold start with dark stored (no light flash in the frame), sign-in light; axe WCAG 2.1 AA on web in both themes Web done by the main session (2026-12-09, see the change summary); Samsung A34 pending (João)
- [x] 5.3 Write `docs/changes/app-dark-theme.md` from `docs/templates/change.md`
- [x] 5.4 Evaluate the ADR candidate (dark theme in the app) and write the ADR or record `Not applicable` with the reason Done: ADR-0004
- [ ] 5.5 Obtain explicit confirmation immediately before archiving
