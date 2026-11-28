---
change_id: s1-05-manager-app-access
date: 2026-11-28
status: in-progress
owners: []
tags: [auth, session, mobile, security]
related_adrs: [ADR-0001]
openspec_change: openspec/changes/archive/2026-11-28-s1-05-manager-app-access/
---

# Manager app access

## Objective

Give the DistriLux sales manager access to the commercial app with her portal credentials (US-016, card S1-05): sign-in, a session that survives between uses, sign-out, and a hard refusal of every role other than `MANAGER`. The repository, still the CITi template, becomes the DistriLux manager app.

## Change made

- `src/features/auth` owns the session lifecycle (`useManagerSession`: `checking`, `signedOut`, `signedIn`), the sign-in form, the home ("Olá, <first name>" and "Sair") and the `ManagerApp` entry component, which `src/app/index.tsx` renders.
- `src/services/session` is the credential boundary: `sessionStore` (`load`, `save`, `clear`) keeps credential and identity as one JSON value under one key, in `expo-secure-store` on Android and iOS and in memory on web (`session-store.web.ts`). A value that does not parse or has an unexpected shape is erased and read as no session. `isSessionUser` and `SESSION_USER_ROLES` are shared with the auth response guards.
- `src/services/http` gains the `credential` request option, sent as `Authorization: Bearer <credential>`; the client never reads storage (design D3).
- The auth service talks to `POST /api/v1/auth/login` (with `client: "mobile"`), `GET /api/v1/auth/me` and `POST /api/v1/auth/logout` of backend change `s1-04-user-authentication`. Responses are checked by hand-written guards; a mismatch is a contract violation.
- `EXPO_PUBLIC_API_URL` is now required (`src/config/env.ts`), defined for Jest in `test/env.ts`, and documented in `.env.example` without the `/api/v1` path.
- `src/features/example` was deleted; `AGENTS.md` now describes the manager app, and the documents that pointed at the deleted example now point at real `auth` files.

## Resulting behavior

- No stored session: the sign-in form (title "Comercial", visible "E-mail" and "Senha" labels above their fields, the password masked, "Entrar"), with local validation ("Informe o e-mail.", "Informe a senha.") and "Entrando…" while pending.
- Sign-in failures keep the email and store nothing: `401` "E-mail ou senha incorretos", `400`, `429`, no connectivity or timeout, and any other server error or response outside the contract each have their own message, announced to assistive technology.
- A manager signing in has the credential and identity stored and sees the home. The password is never stored.
- `SELLER`, `FINANCE` and `ADMIN` see "Este app é exclusivo para a gerência.", the server session just opened is ended with the received credential, and nothing is stored, even when ending it fails.
- Reopening with a stored session shows only a labelled loading indicator ("Verificando sua sessão…"), then: the home with the server identity replacing the stored one; the sign-in form with "Sua sessão expirou. Entre novamente." on `401`; the refusal when the role changed; or, on any other failure, the home with the stored first name, the notice "Não foi possível verificar sua sessão.", the reason and "Tentar novamente", keeping the session.
- While a check started by "Tentar novamente" is pending, the notice text gives way to a disabled "Verificando…" button for at least 600 ms; if it fails again, the notice returns. Signing out during a pending check ends the session and the late result is ignored.
- "Sair" ends the server session best-effort and always removes the local session and shows the sign-in form, with or without connectivity. Sign-in, home and sign-out share one route with no navigation stack, so going back cannot reveal the home.
- On web nothing is persisted; reloading asks for sign-in again.

## Impact

- **Native build:** adds `expo-secure-store` 57.0.4 (exact) and its config plugin in `app.json`. A store build needs a **new native build**; this cannot ship as a JavaScript-only update. Expo Go already includes the module.
- **Routes and navigation:** the `/` route renders `ManagerApp`; no other routes, no deep links.
- **Environment:** `EXPO_PUBLIC_API_URL` is required and public (only a URL). The CI value is the neutral placeholder `https://api.example.com`.
- **Web and CORS:** testing on Expo web against a local backend requires adding the Expo web origin (for example `http://localhost:8081`) to the backend `CORS_ORIGINS`; otherwise the browser blocks every request. The Android emulator reaches the host at `http://10.0.2.2:3001`.
- **Contract risk:** the backend branch `S1-04-auth-roles` was not merged when this was written; a contract change in its review must be reflected here.
- **Security and privacy:** credential only in secure storage (memory on web); no credential reaches `.env` or the source. A refused or signed-out server session that cannot be ended expires on the server after 8 h of inactivity.
- **Template cleanup (breaking for the template):** `src/features/example` no longer exists.
- **Out of scope by decision (João):** the Expo SDK patch versions published after this work started (see Validations) are upgraded in a separate chore pull request, not in this change.
- **Decisions by João that shaped it:** memory-only credential on web; sign-out always removes local access, even offline; credential passed explicitly to the client instead of a storage-aware client; the loading label "Verificando sua sessão…"; back-after-sign-out accepted by the Jest result, with the real Android back checked by hand; `AGENTS.md` and the stale example references updated here (D8).

## Validations executed

Run on 2026-11-28 with Node 22 (the repository asks for Node 24).

- `corepack pnpm format:check`: `All matched files use Prettier code style!`
- `corepack pnpm verify` (exit 0): `typecheck` and `lint` (`--max-warnings=0`) clean; Jest `Test Suites: 12 passed, 12 total`, `Tests: 92 passed, 92 total` (this count includes the `s1-05-offline-data` tests); `test:tooling` `# pass 18`, `# fail 0`; `openspec validate --all --strict` `✓ change/s1-05-manager-app-access`; `skills:check` ok.
- `corepack pnpm test:coverage`: 92 passed; all files 94.89% statements, 89.8% branches, 91.8% functions, 98.51% lines; `features/auth` 100% on all four; `services/session` 96.42% / 92% / 100% / 100%; `services/http` 89.47% / 87.5% / 76.92% / 94.11%.
- `corepack pnpm build`: `Exported: dist`, Android, iOS and web bundles, `Static routes (3)`.
- `corepack pnpm run doctor`: 20/21 on the first run and 19/21 on a second run without network for the bundled-modules list. The only deterministic failure is the SDK patch mismatch (`expo` 57.0.33 vs ~57.0.34, `@expo/metro-runtime`, `expo-asset`, `expo-constants`, `expo-router`, `expo-splash-screen`), published after the work began and left out of this change by decision of João. The React Native Directory check also reports `@react-native-masked-view/masked-view` as unmaintained and no metadata for `expo-modules-core`, both already present before this change.
- After the retry fix, rerun on 2026-11-28: `format:check` clean; `verify` exit 0 with Jest `Tests: 95 passed, 95 total`; `test:coverage` all files 95.21% statements, 89.94% branches, 92.42% functions, 98.61% lines, with `features/auth` hooks at 98.48% / 88.88% / 93.75% / 100% (the counts above are from the first consolidation); `build` `Exported: dist`. `doctor` was not rerun: dependencies and `app.json` did not change.
- **Manual check, partial (João, 2026-11-28):** Android phone with Expo Go, phone hotspot, local backend at `b223995`. Confirmed on screen: local validation of empty fields, refused seller, wrong password, manager sign-in with the greeting, reopening without a password, and the unverified notice with the backend stopped. The test database showed the refused seller's session as ended. Reopening offline was tested by stopping the backend, since airplane mode also cuts the connection to the development server. The check found that "Tentar novamente" gave no feedback while the backend was down; after the fix, João confirmed "Verificando…" on the phone. The code review that followed found the sign-out race, reproduced and covered only by an automated test.
- **Manual check, end of session (João, 2026-11-28):** on the same phone, confirmed that "Tentar novamente" clears the notice once the backend is back, that "Sair" returns to the sign-in form and that the Android back action does not reveal the home.
- **Web check, automated (2026-11-28):** headless Chromium (Playwright) against Expo web on `localhost:8081` and the local backend, at 390x844 and 1440x900: empty fields (no request sent), refused seller, wrong password, manager greeting, reload asking for sign-in again with nothing in browser storage or cookies, sign-out and browser back. No page errors and no horizontal overflow. The unverified notice is not reachable by reloading on web, since the session lives only in memory, and was not checked there. The first run found that the field labels were not visible (only exposed as accessibility labels); fixed, and the check was repeated.
- On wide screens the fields and buttons stretch to the full width. Left as is by decision of João: the target of this delivery is the phone.
- After the label fix, rerun on 2026-11-28: `format:check` clean; `verify` exit 0 with Jest `Tests: 96 passed, 96 total` and `test:tooling` `# pass 18`, `# fail 0`; `test:coverage` all files 95.21% statements, 89.94% branches, 92.42% functions, 98.61% lines; `build` `Exported: dist`.
- **GIF evidence:** [android-sign-in.gif](assets/s1-05-manager-app-access/android-sign-in.gif), recorded on the Android phone: refused seller, wrong password (mistyped e-mail), manager greeting and sign-out. Frames showing the keyboard and the status bar were removed. **It was recorded before the label fix, so its fields have no visible labels** (decision of João: keep it and say so).

## Related artifacts

- Proposal: `openspec/changes/archive/2026-11-28-s1-05-manager-app-access/proposal.md`
- Specification: `openspec/specs/auth/spec.md` (delta: `openspec/changes/archive/2026-11-28-s1-05-manager-app-access/specs/auth/spec.md`)
- Design: `openspec/changes/archive/2026-11-28-s1-05-manager-app-access/design.md`
- Tasks: `openspec/changes/archive/2026-11-28-s1-05-manager-app-access/tasks.md`
- Related change: `docs/changes/s1-05-offline-data.md`
- ADRs: [ADR-0001](../adr/0001-session-credential-boundary.md).

## Usage

Set `EXPO_PUBLIC_API_URL` in `.env` (see `.env.example`), start the backend, then `pnpm start`. Sign in with a portal user whose role is `MANAGER`.

## Implementation notes

- ADR evaluation: triggers fired — a durable system boundary (the indicator features will make authenticated calls through `src/services/session` without importing `auth`) and a security invariant (credential only in secure storage on devices, only in memory on web). Recorded in [ADR-0001](../adr/0001-session-credential-boundary.md), created with João's approval on 2026-11-28.
- A refused user's server session is ended best-effort; the 24-hour absolute session limit is a backend follow-up.
