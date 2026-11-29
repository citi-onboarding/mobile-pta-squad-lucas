## ADDED Requirements

### Requirement: Sign-out in progress

From the moment "Sair" is chosen until the sign-in form is shown, the sign-out button SHALL read "Saindo…", every button of the home MUST be disabled, and no session check MUST be started. The home MUST NOT be shown again after the sign-in form, whatever answers arrive later.

#### Scenario: Server is slow to answer the sign-out

- **WHEN** the manager chooses "Sair" and the server has not answered yet
- **THEN** the button reads "Saindo…" and is disabled

#### Scenario: Retry during sign-out

- **WHEN** the unverified notice is shown, the manager chooses "Sair" and presses "Tentar novamente" before the server answers
- **THEN** "Tentar novamente" is disabled, no session check is sent, and after the sign-out the sign-in form stays with nothing stored

### Requirement: Secure storage failures

A failure of the secure storage MUST NOT leave the app on the loading indicator or keep the user signed in after the session ended.

- A stored session that cannot be read counts as no session.
- Whenever the local session ends (sign-out, rejected session or refused role), the cached data SHALL be removed and the sign-in form shown, with the message of that case, even if the stored credential cannot be deleted.
- When a manager signs in and the session cannot be stored, the app SHALL ask the server to end that session, SHALL keep the user on the sign-in form and SHALL show "Não foi possível salvar sua sessão neste aparelho. Tente novamente.".
- When a valid session is checked and the returned identity cannot be stored, the home SHALL still be shown with that identity.

#### Scenario: Unreadable session on opening

- **WHEN** the app opens and reading the stored session fails
- **THEN** the sign-in form is shown

#### Scenario: Credential cannot be deleted on sign-out

- **WHEN** the manager chooses "Sair" and deleting the stored session fails
- **THEN** the cached data is removed and the sign-in form is shown

#### Scenario: Credential cannot be deleted after rejection

- **WHEN** the app reopens, the server answers the check with `401` and deleting the stored session fails
- **THEN** the sign-in form shows "Sua sessão expirou. Entre novamente."

#### Scenario: Session cannot be stored on sign-in

- **WHEN** a manager signs in and storing the session fails
- **THEN** the server is asked to end that session with the received credential, and the sign-in form shows "Não foi possível salvar sua sessão neste aparelho. Tente novamente."

#### Scenario: Identity cannot be stored on restore

- **WHEN** the app reopens, the server accepts the session and storing the returned identity fails
- **THEN** the home is shown with that identity

### Requirement: Unverified notice announcement

The unverified-session notice SHALL be announced to assistive technologies when it appears and when it returns after a failed retry.

#### Scenario: Notice is a live region

- **WHEN** the home shows the unverified notice, including while a retry is pending
- **THEN** the notice is inside a region that announces its changes politely and stays in place during the retry
