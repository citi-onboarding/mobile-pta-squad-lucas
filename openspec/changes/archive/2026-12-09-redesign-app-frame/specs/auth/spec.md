## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Home greeting

**Reason**: The greeting moves to the frame header and "Sair" to the profile card, which every signed-in area shares.
**Migration**: See `app-frame` requirements "Frame header" (greeting "Olá, <first name>" and safe areas) and "Profile card" ("Sair").
