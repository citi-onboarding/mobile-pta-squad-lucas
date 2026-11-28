## Why

The review of branch `S1-05-app-login` found that ending the session is not reliable in three situations: a retry started while sign-out is waiting for the server brings the home back and can store the credential again; a failure of the device's secure storage can leave the app stuck or signed in; and a cached query still in flight can store data again after the session ended. The unverified-session notice is also not announced to assistive technologies.

## What Changes

- While sign-out is pending, the sign-out button reads "Saindo…", both home buttons are disabled and no new session check can start.
- A failure of the secure storage never traps the user: an unreadable session counts as no session; ending the session always removes the cached data and shows the sign-in form, even if the credential cannot be deleted; a sign-in whose session cannot be stored ends the server session and shows "Não foi possível salvar sua sessão neste aparelho. Tente novamente.".
- A cached query that started before the session ended no longer stores its response.
- The unverified-session notice is announced when it appears and when it returns after a failed retry.

Non-goals: new screens or navigation, encryption or expiry of cached data, any backend change, and layout changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `auth`: behavior while signing out, behavior when the secure storage fails, and announcement of the unverified notice.
- `offline-data`: queries in flight when the session ends.

## Impact

- **Code:** `useManagerSession`, the home, the auth messages, `src/services/storage` and `fetchWithCache`.
- **API contract, navigation and deep links, environment:** no change.
- **Security and privacy:** closes a path that stored the credential again after sign-out. If the secure storage cannot delete the credential, it may remain on the device (see design, Risks).
- **Native build:** none; ships as JavaScript only.
- **Accessibility:** the notice is announced on Android and web; iOS cannot be verified.
- **Documentation:** `docs/changes/s1-05-session-hardening.md` and the ADR evaluation.
