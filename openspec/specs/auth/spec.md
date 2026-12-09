# auth Specification

## Purpose

Gives the DistriLux sales manager access to the commercial app with her portal credentials, keeps her signed in between uses, and keeps every other role out.

## Requirements

### Requirement: Sign-in form

When no session is active, the app SHALL ask the user to sign in, showing the title "Comercial", the text "Entre com o mesmo e-mail e senha do portal.", a field labelled "E-mail", a masked field labelled "Senha" and a button "Entrar". It MUST NOT offer self-registration or password recovery. Each field label MUST be visible on screen, above its field, whether the field is empty or filled. Every field and button MUST expose an accessible role and label.

#### Scenario: First launch without a session

- **WHEN** the app opens with no stored session
- **THEN** the sign-in form is shown with the title, the text, both fields and the "Entrar" button, and nothing else of the app is shown

#### Scenario: Field labels are visible

- **WHEN** the sign-in form is shown
- **THEN** the texts "E-mail" and "Senha" are visible above their fields

#### Scenario: Password is masked and accessible

- **WHEN** the sign-in form is shown
- **THEN** the "Senha" field hides its content, and both fields and the button can be found by their accessible labels

### Requirement: Sign-in submission

Choosing "Entrar" SHALL send the email, with leading and trailing whitespace removed, and the password exactly as typed to the portal backend, identifying the client as mobile. An empty email MUST show "Informe o e-mail." and an empty password "Informe a senha." next to the field, and nothing is sent. While the attempt is pending, the button SHALL read "Entrando…" and be disabled, and an earlier failure message MUST NOT be shown. A response that does not match the agreed contract MUST NOT sign the user in.

#### Scenario: Email is trimmed and the client is identified

- **WHEN** the user types " fernanda@distrilux.com.br " and the password and chooses "Entrar"
- **THEN** the backend receives the email "fernanda@distrilux.com.br", the password unchanged and the mobile client identification

#### Scenario: Empty fields are refused locally

- **WHEN** the user chooses "Entrar" with an empty email and an empty password
- **THEN** "Informe o e-mail." and "Informe a senha." are shown and no request is sent

#### Scenario: Pending attempt

- **WHEN** a sign-in attempt is pending after an earlier failure
- **THEN** the button reads "Entrando…" and is disabled, and the earlier failure message is not shown

#### Scenario: Response outside the contract

- **WHEN** the backend answers the sign-in with success but without a valid user or credential
- **THEN** the user stays on the sign-in form with "O servidor não conseguiu responder corretamente. Tente novamente em instantes." and nothing is stored

### Requirement: Sign-in failure messages

A failed sign-in SHALL keep the user on the sign-in form with the typed email, store nothing, allow a new attempt and show the reason, announced to assistive technologies:

- incorrect email or password (`401`): "E-mail ou senha incorretos"
- request refused as invalid (`400`): "Não foi possível validar os dados. Confira o e-mail e a senha e tente novamente."
- too many requests (`429`): "Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente."
- no connection or no answer in time: "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."
- any other server error: "O servidor não conseguiu responder corretamente. Tente novamente em instantes."

#### Scenario: Wrong credentials

- **WHEN** the backend answers the sign-in with `401`
- **THEN** "E-mail ou senha incorretos" is shown, the email stays filled and nothing is stored

#### Scenario: Invalid request

- **WHEN** the backend answers the sign-in with `400`
- **THEN** "Não foi possível validar os dados. Confira o e-mail e a senha e tente novamente." is shown

#### Scenario: Too many attempts

- **WHEN** the backend answers the sign-in with `429`
- **THEN** "Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente." is shown

#### Scenario: No connectivity or timeout

- **WHEN** the sign-in request cannot reach the server or gets no answer in time
- **THEN** "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." is shown

#### Scenario: Server error

- **WHEN** the backend answers the sign-in with `500`
- **THEN** "O servidor não conseguiu responder corretamente. Tente novamente em instantes." is shown

#### Scenario: Retry after a failure

- **WHEN** a sign-in failed and the user chooses "Entrar" again with correct manager credentials
- **THEN** the manager is signed in

### Requirement: Manager-only access

Only users with the `MANAGER` role SHALL get into the app. When a user of any other role signs in successfully, the app MUST ask the server to end the session it just opened, using the received credential, MUST NOT store the credential or the identity, and SHALL keep the user on the sign-in form with "Este app é exclusivo para a gerência.". The refusal MUST be shown even when ending the server session fails.

#### Scenario: Seller is refused

- **WHEN** a `SELLER` signs in with correct credentials
- **THEN** "Este app é exclusivo para a gerência." is shown, the server is asked to end that session with the received credential, and nothing is stored

#### Scenario: Finance and administrator are refused

- **WHEN** a `FINANCE` or an `ADMIN` user signs in with correct credentials
- **THEN** "Este app é exclusivo para a gerência." is shown and nothing is stored

#### Scenario: Refusal survives a failed server sign-out

- **WHEN** a `SELLER` signs in and the request to end the session cannot reach the server
- **THEN** "Este app é exclusivo para a gerência." is still shown and nothing is stored

### Requirement: Credential storage

After a successful manager sign-in, the app SHALL keep the session credential and the identity returned by the server (id, name, email and role). On Android and iOS they MUST be kept only in the device's secure storage. On web they MUST be kept only in memory, so reloading the app asks for sign-in again. The password MUST never be stored.

#### Scenario: Manager signs in on a device

- **WHEN** the manager signs in successfully on Android or iOS
- **THEN** the credential and the identity are in secure storage and the password is not stored anywhere

#### Scenario: Manager signs in on web

- **WHEN** the manager signs in successfully on web and then reloads the app
- **THEN** nothing was persisted and the sign-in form is shown

### Requirement: Authenticated requests

Every request to the portal backend that requires a session SHALL carry the stored credential as `Authorization: Bearer <credential>`. Requests that do not require a session, including sign-in, MUST NOT carry it.

#### Scenario: Identity check carries the credential

- **WHEN** the app checks a stored session
- **THEN** the request carries `Authorization: Bearer` followed by the stored credential

#### Scenario: Sign-in carries no credential

- **WHEN** the user signs in
- **THEN** the sign-in request has no `Authorization` header

### Requirement: Session restore

When the app opens with a stored session, it SHALL check it with the server before deciding what to show, showing only a loading indicator, announced to assistive technologies as "Verificando sua sessão…", while it checks.

- Valid session of a manager: the home is shown with the identity returned by the server, which replaces the stored one.
- Session rejected (`401`): the stored credential and identity are removed and the sign-in form shows "Sua sessão expirou. Entre novamente.".
- Valid session whose role is no longer `MANAGER`: handled as a refused sign-in — the server is asked to end the session, local data is removed and "Este app é exclusivo para a gerência." is shown.
- Any other failure (no connection, timeout, server error or an answer outside the contract): the home is shown with the stored identity and the notice "Não foi possível verificar sua sessão." with the reason from the sign-in failure messages and a "Tentar novamente" button that checks again. The stored session is kept.

While a check started by "Tentar novamente" is pending, the home SHALL stay, the notice title and reason MUST NOT be shown, and the button SHALL read "Verificando…" and be disabled. This state SHALL last at least 600 milliseconds, so the attempt is perceivable even when it fails immediately. If the check fails again, the notice returns with the reason of the latest failure. Signing out while a check is pending MUST end the session, and the result of that check MUST be ignored.

#### Scenario: Valid session on reopening

- **WHEN** the app reopens with a stored manager session that the server accepts
- **THEN** the home is shown without asking for the password

#### Scenario: Loading while checking

- **WHEN** the session check is pending
- **THEN** only a loading indicator announced as "Verificando sua sessão…" is shown, neither the sign-in form nor the home

#### Scenario: Expired session

- **WHEN** the app reopens and the server answers the check with `401`
- **THEN** the stored credential and identity are removed and the sign-in form shows "Sua sessão expirou. Entre novamente."

#### Scenario: Role changed

- **WHEN** the app reopens and the server returns the user with the `SELLER` role
- **THEN** the server is asked to end the session, local data is removed and "Este app é exclusivo para a gerência." is shown

#### Scenario: Reopening without connectivity

- **WHEN** the app reopens with a stored manager session and the check cannot reach the server
- **THEN** the home is shown with the stored first name, the notice "Não foi possível verificar sua sessão.", the reason "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." and a "Tentar novamente" button, and the stored session is kept

#### Scenario: Retry after connectivity returns

- **WHEN** the notice is shown and the user chooses "Tentar novamente" after the server becomes reachable and accepts the session
- **THEN** the notice disappears and the home stays

#### Scenario: Retry while the server is still unreachable

- **WHEN** the notice is shown and the user chooses "Tentar novamente" while the server cannot be reached
- **THEN** the button reads "Verificando…" and is disabled, the notice title and reason are hidden for at least 600 milliseconds, and then the notice returns with "Tentar novamente" enabled and the stored session kept

#### Scenario: Only one retry at a time

- **WHEN** a check started by "Tentar novamente" is pending and the user presses the button again
- **THEN** no additional check is sent

#### Scenario: Sign-out while a retry is pending

- **WHEN** the manager chooses "Sair" while a check started by "Tentar novamente" is pending, and the server later accepts that check
- **THEN** the sign-in form stays, the home is not shown again and no credential or identity is stored

### Requirement: Sign-out

Choosing "Sair" SHALL ask the server to end the session with the stored credential and SHALL always remove the stored credential and identity and show the sign-in form, whether the server confirms, rejects or cannot be reached. Going back after signing out MUST NOT reveal the home.

#### Scenario: Server confirms

- **WHEN** the manager chooses "Sair" and the server answers `204`
- **THEN** the stored credential and identity are removed and the sign-in form is shown

#### Scenario: No connectivity

- **WHEN** the manager chooses "Sair" and the request cannot reach the server
- **THEN** the stored credential and identity are still removed and the sign-in form is shown

#### Scenario: Back after sign-out

- **WHEN** the manager signs out and then uses the system back action
- **THEN** the home is not shown again

### Requirement: Sign-out in progress

From the moment "Sair" is chosen on the profile card until the sign-in form is shown, the card SHALL stay open with the button reading "Saindo…" and disabled, a tap outside the card and the system back action MUST NOT close it, every button of the signed-in screens MUST be disabled, and no session check MUST be started. What the tabs show SHALL stay as it was until the sign-in form is shown; only then SHALL the previous session's data be forgotten. The signed-in screens MUST NOT be shown again after the sign-in form, whatever answers arrive later.

#### Scenario: Server is slow to answer the sign-out

- **WHEN** the manager chooses "Sair" on the profile card and the server has not answered yet
- **THEN** the card stays open and its button reads "Saindo…" and is disabled

#### Scenario: Content stays while signing out

- **WHEN** the manager is on "Risco" with the list shown, chooses "Sair" and the server has not answered yet
- **THEN** the list rows are still shown, not the loading state

#### Scenario: Retry during sign-out

- **WHEN** the unverified notice is shown, the manager chooses "Sair" and the server has not answered yet
- **THEN** "Tentar novamente" is disabled, no session check is sent, and after the sign-out the sign-in form stays with nothing stored

#### Scenario: Nothing of the previous session after signing in again

- **WHEN** the manager signs out from "Risco" and signs in again
- **THEN** the list of the previous session is not shown before the new answer arrives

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

### Requirement: Session rejected by a data query

While a manager is signed in, a portal data query answered with `401` SHALL end the local session with the same outcome as an expired session on reopening: the stored credential, the stored identity and every cached copy are removed, and the sign-in form shows "Sua sessão expirou. Entre novamente.". The server is not asked to end the session, since it already rejected it.

#### Scenario: Data query rejected

- **WHEN** a signed-in manager's data query is answered `401`
- **THEN** no credential, identity or cached copy remains and the sign-in form shows "Sua sessão expirou. Entre novamente."

#### Scenario: Rejection without a signed-in manager is ignored

- **WHEN** a data query is answered `401` while the sign-in form is shown
- **THEN** the sign-in form stays without the expired-session message
