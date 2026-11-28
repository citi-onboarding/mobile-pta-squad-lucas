## Why

Fernanda, DistriLux's sales manager, spends most of the week visiting customers and needs the commercial app on her phone (US-016, card S1-05). Before any indicator can be shown, the app needs access control: she signs in with her portal email and password, stays signed in between uses, and can sign out, while users of other roles are refused. The repository is still the CITi template, so this change also turns it into the DistriLux manager app.

## What Changes

- Sign-in with the portal email and password against the backend contract of change `s1-04-user-authentication` (`POST /api/v1/auth/login` with `client: "mobile"`).
- Only `MANAGER` users get in. Any other role sees "Este app é exclusivo para a gerência.", the session the server just opened is ended, and nothing is stored on the device.
- The session credential is stored in the device's secure storage (in memory only on web) and sent as `Authorization: Bearer <token>` on authenticated requests.
- On app start, a stored session is checked with `GET /api/v1/auth/me`: valid → home; rejected → sign-in with "Sua sessão expirou. Entre novamente."; unreachable server → home with the last known identity and a notice offering a new attempt.
- Minimal home greeting the manager by first name ("Olá, Fernanda") with a "Sair" button.
- "Sair" asks the server to end the session (`POST /api/v1/auth/logout`) and always removes local access, even without connectivity.
- The API base URL becomes a required configuration value pointing at the portal backend; `.env.example` documents it, including `10.0.2.2` for the Android emulator.
- **BREAKING (template):** `src/features/example` is removed, the entry route points at the manager app, and `AGENTS.md` describes the DistriLux manager app instead of a template.

Non-goals:

- Indicators, at-risk customers, notices, pull-to-refresh and tab navigation (sprints 2 and 3).
- The cached-query function and offline data (change `s1-05-offline-data`).
- Password recovery, self-registration, biometrics, "remember me".
- The 24-hour absolute session limit (backend follow-up).
- App name, slug, scheme, icons or splash in `app.json`; any backend change.
- Any direct call to the ERP (RN-14).

## Capabilities

### New Capabilities

- `auth`: manager-only access to the app — sign-in, secure credential storage, authenticated requests, session restore, the identity greeting and sign-out.

### Modified Capabilities

None. No consolidated spec exists yet in this repository.

## Impact

- **Code:** new `src/features/auth/`; `src/app/` routes and layout for the sign-in and protected home; `src/services/http/` gains bearer credentials; a secure-storage boundary under `src/services/`; `src/config/env.ts` and `.env.example`; `test/setup.ts` fakes for the new native module; `src/features/example/` deleted.
- **API contract:** consumes `POST /api/v1/auth/login`, `GET /api/v1/auth/me` and `POST /api/v1/auth/logout` from backend change `s1-04-user-authentication` (branch `S1-04-auth-roles`, not yet merged). A contract change in that review must be reflected here.
- **Navigation and deep links:** entry route becomes the sign-in or the home, depending on the session; no internal deep link is offered. Going back after "Sair" never reveals the home.
- **Environment:** `EXPO_PUBLIC_API_URL` becomes required and points at the portal backend. It is public, and only a URL; no credential or ERP key reaches the app.
- **Security and privacy:** the password is never stored; the credential lives only in secure storage on Android and iOS, and only in memory on web.
- **Native build:** adds `expo-secure-store`, a native module, and its config plugin to `app.json` `plugins`. It is available in Expo Go for development, but a store build needs a **new native build**; this cannot ship as a JavaScript-only update.
- **Platform differences:** on web the credential is not persisted, so reloading asks for sign-in again. Testing on Expo web against a local backend requires adding the Expo web origin to the backend `CORS_ORIGINS`.
- **Accessibility:** every field, button and message has an accessible role and label; messages are announced.
- **Documentation:** `AGENTS.md` project description, `docs/changes/s1-05-manager-app-access.md` at consolidation, and the ADR evaluation.
