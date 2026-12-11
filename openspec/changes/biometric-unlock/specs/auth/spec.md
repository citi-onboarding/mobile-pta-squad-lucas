## MODIFIED Requirements

### Requirement: Sign-out

Choosing "Sair" SHALL always end the session, whether the fingerprint unlock is on or off and whether the device has a reader: it SHALL ask the server to end the session with the stored credential and SHALL always remove the stored credential, the identity and the cached data and show the sign-in form, whether the server confirms, rejects or cannot be reached. "Sair" MUST NOT lock the app and MUST NOT turn the fingerprint unlock off. Going back after signing out MUST NOT reveal the home.

#### Scenario: Server confirms

- **WHEN** the manager chooses "Sair" and the server answers `204`
- **THEN** the stored credential and identity are removed and the sign-in form is shown

#### Scenario: No connectivity

- **WHEN** the manager chooses "Sair" and the request cannot reach the server
- **THEN** the stored credential and identity are still removed and the sign-in form is shown

#### Scenario: Back after sign-out

- **WHEN** the manager signs out and then uses the system back action
- **THEN** the home is not shown again

#### Scenario: "Sair" ends the session while the fingerprint unlock is on

- **WHEN** the manager chooses "Sair" with the fingerprint unlock on and the reader ready
- **THEN** the sign-out request is sent, the stored credential, the identity and the cached data are removed, the sign-in form is shown with the e-mail and password fields, the lock screen is not shown and the reader is not asked

### Requirement: Session restore

When the app opens with a stored session, it SHALL check it with the server before deciding what to show, showing only a loading indicator, announced to assistive technologies as "Verificando sua sessão…", while it checks. When the fingerprint unlock is on and the device still has a reader with something enrolled, the app SHALL instead show the lock screen at once and run the check behind it, as the "Fingerprint lock screen" requirement describes; every outcome below then applies after the owner is confirmed, except a refused session, which is shown at once.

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

## ADDED Requirements

### Requirement: Fingerprint unlock switch

On Android and iOS, the profile card SHALL show a switch named "Desbloqueio por digital" when, and only when, the device has a fingerprint or face reader with at least one fingerprint or face enrolled. The switch MUST NOT be shown on web, on a device without a reader, or on a device where nothing is enrolled. It SHALL start off. Turning it on SHALL ask for the reader at once and SHALL turn on only if the reader accepts the owner. If the owner cancels the reader, the switch MUST stay off and no message MUST be shown. If the reader fails for any other reason, the switch MUST stay off and "Não foi possível confirmar a digital." SHALL be shown next to it, announced to assistive technologies. Turning it off MUST NOT ask for the reader. The choice SHALL be kept on the device, and MUST survive closing the app and every sign-out; it belongs to the device, not to a session. The switch SHALL change only after the choice is saved on the device: if saving fails, the switch MUST keep its previous position and "Não foi possível salvar a escolha." SHALL be shown next to it, announced to assistive technologies. "Sair" MUST NOT carry an accessibility hint about the fingerprint, since it always ends the session. The switch MUST expose the role of a switch, its name and whether it is on, and its fingerprint icon MUST be legible in the light and in the dark theme.

#### Scenario: Not offered without a ready reader

- **WHEN** the profile card is opened on a device with no reader, or with nothing enrolled
- **THEN** no "Desbloqueio por digital" switch is shown

#### Scenario: Not offered on web

- **WHEN** the profile card is opened on web
- **THEN** no "Desbloqueio por digital" switch is shown

#### Scenario: Starts off and turns on after the fingerprint

- **WHEN** the profile card is opened on a device with an enrolled fingerprint, and the manager turns the switch on and the reader accepts
- **THEN** the switch was off before, the reader was asked once when it was turned on, and the switch is on and stays on when the card is opened again

#### Scenario: Cancelled reader keeps it off in silence

- **WHEN** the manager turns the switch on and cancels the reader
- **THEN** the switch is off and no message is shown

#### Scenario: Failed reader keeps it off and says so

- **WHEN** the manager turns the switch on and the reader fails without a cancel
- **THEN** the switch is off and "Não foi possível confirmar a digital." is shown

#### Scenario: Turning off asks for nothing

- **WHEN** the switch is on and the manager turns it off
- **THEN** the reader is not asked, the switch is off and the choice is kept

#### Scenario: A choice that cannot be saved keeps the switch off

- **WHEN** the manager turns the switch on, the reader accepts and saving the choice on the device fails
- **THEN** the switch is off and "Não foi possível salvar a escolha." is shown

#### Scenario: "Sair" carries no fingerprint hint

- **WHEN** the profile card is opened with the unlock on and a ready reader
- **THEN** "Sair" has no accessibility hint

#### Scenario: The choice survives the full sign-out

- **WHEN** the switch is on and the manager ends the session with "Entrar com outra conta"
- **THEN** the choice is still on for the next session on that device

#### Scenario: The icon is legible in both themes

- **WHEN** the profile card is opened in the light theme and then in the dark theme
- **THEN** the fingerprint icon is navy on the light theme and white on the dark one

### Requirement: Fingerprint lock screen

While the fingerprint unlock is on and the device still has a reader with something enrolled, opening the app with a stored session SHALL show a lock screen instead of the home, over the sign-in's scene, and nothing of the session's content MUST be shown until the owner is confirmed. The lock screen SHALL show "Olá, <first name>" with the first name of the stored identity, the text "Toque no sensor para entrar.", a button "Desbloquear com digital" and a button "Entrar com outra conta", and MUST NOT show the e-mail and password fields. The reader SHALL open by itself when the lock screen appears. The phone's own PIN, pattern or password MUST be accepted as an alternative to the fingerprint. When the owner is confirmed, the connection of a sign-in SHALL play and the home SHALL be shown with the identity the server returns. If the owner cancels or the reader fails, the lock screen MUST stay and "Desbloquear com digital" SHALL ask again. The server's check of the stored session SHALL run behind the lock screen. If the server refuses the session (`401`) or says the role is no longer manager, the sign-in form SHALL be shown at once, with "Sua sessão expirou. Entre novamente." or "Este app é exclusivo para a gerência.", without waiting for the fingerprint, and a fingerprint accepted afterwards MUST NOT open anything. If the server cannot be reached, a confirmed owner SHALL see the home with the stored identity and the notice that session restore describes. The app MUST NOT lock when the unlock is off, or when the device has no reader or nothing enrolled. No password MUST be stored or read for the fingerprint: it only decides whether the stored session is shown.

#### Scenario: The lock screen replaces the home

- **WHEN** the app opens with a stored session, the unlock on and a ready reader
- **THEN** "Olá, Fernanda" (the stored first name), "Toque no sensor para entrar.", "Desbloquear com digital" and "Entrar com outra conta" are shown, the e-mail field is not, and the reader was asked once without any press

#### Scenario: The fingerprint opens the home

- **WHEN** the lock screen is shown and the reader accepts
- **THEN** the home is shown for the identity the server returned, the lock text is gone and the stored identity is replaced by the server's

#### Scenario: The connection plays from the lock screen

- **WHEN** the lock screen is shown on a device that draws the scene and the reader accepts
- **THEN** the scene is drawn behind the lock screen, the lock card stays (not the e-mail and password fields) while the connection plays, and the home is shown under the flash at the same moment as after a sign-in

#### Scenario: A cancelled reader keeps the lock

- **WHEN** the lock screen is shown and the owner cancels the reader
- **THEN** the lock screen stays, the home is not shown, and choosing "Desbloquear com digital" asks the reader again and a fingerprint accepted then opens the home

#### Scenario: A failed reader keeps the lock

- **WHEN** the lock screen is shown and the reader fails without a cancel
- **THEN** the lock screen stays and the home is not shown

#### Scenario: The phone's PIN is accepted

- **WHEN** the reader is asked for the owner
- **THEN** the request allows the phone's own PIN, pattern or password as an alternative to the fingerprint

#### Scenario: Refused session behind the lock

- **WHEN** the lock screen is shown and the server answers the check with `401`
- **THEN** the sign-in form is shown with "Sua sessão expirou. Entre novamente." without the fingerprint being accepted, and the stored credential and identity are removed

#### Scenario: A fingerprint accepted after a refusal opens nothing

- **WHEN** the server refused the session behind the lock and the reader is accepted afterwards
- **THEN** the sign-in form stays and the home is not shown

#### Scenario: Role changed behind the lock

- **WHEN** the lock screen is shown and the server returns the user with the `SELLER` role
- **THEN** the sign-in form is shown with "Este app é exclusivo para a gerência." and local data is removed

#### Scenario: Server unreachable behind the lock

- **WHEN** the lock screen is shown, the check cannot reach the server and the reader accepts
- **THEN** the home is shown with the stored first name and the notice "Não foi possível verificar sua sessão.", and the stored session is kept

#### Scenario: Nothing to ask without a ready reader

- **WHEN** the app opens with a stored session, the unlock on and the device has no reader or nothing enrolled
- **THEN** the home is shown as in a restore, and the reader is never asked

#### Scenario: Nothing to ask while the unlock is off

- **WHEN** the app opens with a stored session, the unlock off and a ready reader
- **THEN** the home is shown as in a restore, and the reader is never asked

### Requirement: Lock after the background

While the fingerprint unlock is on, the reader is ready and a session is open, the app SHALL show the lock screen again when it returns to the foreground after 30 seconds or more in the background, and the reader SHALL open by itself. The server's check of the stored session SHALL run again behind that lock screen, with the outcomes the "Fingerprint lock screen" requirement describes. It MUST NOT lock when it returns before 30 seconds, when the unlock is off, or when the reader is no longer ready. A confirmed owner SHALL see the home again for the same session, without a new sign-in.

#### Scenario: A short trip to the background keeps the session open

- **WHEN** the app goes to the background and returns after 20 seconds
- **THEN** the home is still shown and the reader was not asked

#### Scenario: A long trip to the background locks

- **WHEN** the app goes to the background and returns after 35 seconds
- **THEN** the lock screen is shown, the home is not, and the reader opens by itself

#### Scenario: The owner unlocks after a long trip

- **WHEN** the lock screen shown after a long trip is open and the reader accepts
- **THEN** the session is checked with the server again and the home is shown again for the same session

#### Scenario: No lock while the unlock is off

- **WHEN** the unlock is off and the app returns after 35 seconds in the background
- **THEN** the home is still shown and the reader was not asked

### Requirement: Privacy cover outside the foreground

While the fingerprint unlock is on and a session is open, the app SHALL cover its content with an opaque cover in the theme's colors as soon as it stops being in the foreground (inactive, as in the app switcher, or in the background), so that neither the system's app switcher snapshot nor the first frames after returning show the session's content. While the cover is up, the content MUST NOT be reachable by assistive technologies. When the app returns before 30 seconds, the cover SHALL go away and the same screen SHALL be shown; after 30 seconds or more, the lock screen SHALL be shown instead. The app MUST NOT show the cover while the unlock is off.

#### Scenario: The content is covered in the background

- **WHEN** the home is shown with the unlock on and the app goes to the background
- **THEN** the cover is shown and the home's content is not on screen nor reachable by a screen reader

#### Scenario: The content is covered while inactive

- **WHEN** the home is shown with the unlock on and the app becomes inactive
- **THEN** the cover is shown and the home's content is not on screen

#### Scenario: A short trip brings the content back

- **WHEN** the app returns to the foreground 20 seconds after the cover was shown
- **THEN** the cover is gone and the home is shown again

#### Scenario: A long trip shows the lock screen

- **WHEN** the app returns to the foreground 35 seconds after the cover was shown
- **THEN** the lock screen is shown and the home is not

#### Scenario: No cover while the unlock is off

- **WHEN** the home is shown with the unlock off and the app goes to the background
- **THEN** no cover is shown

### Requirement: Another account from the lock screen

Choosing "Entrar com outra conta" on the lock screen SHALL ask the server to end the session with the stored credential and SHALL always remove the stored credential, the identity and the cached data and show the whole sign-in form (card, fields and button, with the card's background following its height), whether the server confirms, rejects or cannot be reached. It MUST NOT show the expired-session notice, and MUST NOT turn the fingerprint unlock off.

#### Scenario: The sign-in form after the lock

- **WHEN** the lock screen is shown and the manager chooses "Entrar com outra conta"
- **THEN** the "E-mail" and "Senha" fields and the "Entrar" button are shown, the expired-session notice is not, the stored credential and identity are removed and the sign-out request was sent

#### Scenario: The form's background follows the card after the lock

- **WHEN** the sign-in form is shown after "Entrar com outra conta" and the card is measured at one height and then at a taller one
- **THEN** the card's background has the size of the latest measurement

#### Scenario: The server cannot be reached

- **WHEN** the manager chooses "Entrar com outra conta" and the sign-out request cannot reach the server
- **THEN** the stored credential and identity are still removed and the sign-in form is shown

### Requirement: Face ID usage text on iOS

The iOS build MUST declare, in Portuguese, why the app uses Face ID: "Permitir que a DistriLux use o Face ID para desbloquear o app.".

#### Scenario: The Face ID text is declared

- **WHEN** the app's configuration is read for the iOS build
- **THEN** the Face ID usage description is the text above

### Requirement: The lock covers every tab

While the session is not confirmed (the check is pending, the lock screen is up or nobody is signed in), the app SHALL show the content of no tab and SHALL NOT show the frame (header and tab bar); it SHALL go to the Início route, where the lock screen or the sign-in is. This holds whichever tab was open when the lock came after the background and whichever route the app was opened on (a link into Risco or Avisos). The app MUST NOT restore the route a link asked for after the owner is confirmed: it shows Início. A check of the session that started before the lock came MUST be ignored when it answers, so that it never opens the session again without the fingerprint.

#### Scenario: A lock that comes while Risco is open

- **WHEN** the manager is on Risco with the unlock on and the app returns after 60 seconds in the background
- **THEN** the lock screen is shown and the reader opens by itself, and the list, the header and the tab bar are not shown

#### Scenario: The tab's content goes before the way to Início ends

- **WHEN** the manager is on Risco with the unlock on, the app returns after 60 seconds in the background and the way to Início has not finished yet
- **THEN** the list is already not shown, neither drawn nor reachable by a screen reader

#### Scenario: The fingerprint after a lock from another tab

- **WHEN** the lock screen was shown from Risco and the reader accepts
- **THEN** the home is shown with the frame, for the same session

#### Scenario: A link into Risco meets the lock

- **WHEN** the app opens on the route of Risco with a stored session, the unlock on and a ready reader
- **THEN** the lock screen is shown and the reader opens by itself, and the list, the header and the tab bar are not shown

#### Scenario: A link into Risco, then the fingerprint

- **WHEN** the app opened on the route of Risco is locked and the reader accepts
- **THEN** the home (Início) is shown, not Risco

#### Scenario: A pending retry answers after a lock

- **WHEN** the notice "Não foi possível verificar sua sessão." is shown, the manager chooses "Tentar novamente", the app locks after 35 seconds in the background with the unlock on, and the server accepts the pending retry afterwards
- **THEN** the lock screen stays and the home is not shown until the fingerprint is accepted
