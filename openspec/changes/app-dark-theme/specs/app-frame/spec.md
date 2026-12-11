## MODIFIED Requirements

### Requirement: Profile card

The header SHALL show the manager's initials (first and last word of the name) as a button with the accessible name "Perfil de <full name>" and an expanded state. Choosing it SHALL open a card with the full name, the role ("Gerente" for a manager), a "Modo escuro" switch and a "Sair" button. A tap outside the card, the system back action and Esc on web SHALL close it without signing out.

#### Scenario: Opening the profile

- **WHEN** Fernanda Cavalcanti chooses "Perfil de Fernanda Cavalcanti"
- **THEN** a card shows "Fernanda Cavalcanti", "Gerente", the "Modo escuro" switch and "Sair", and the profile button reports it is expanded

#### Scenario: Closing the profile

- **WHEN** the profile card is open and the manager uses the system back action
- **THEN** the card closes and the manager stays signed in on the same tab

## ADDED Requirements

### Requirement: Dark theme

The signed-in app SHALL offer a light and a dark theme, switched by the "Modo escuro" switch of the profile card, which SHALL have the switch role, the accessible name "Modo escuro" and its checked state. Switching SHALL change every signed-in surface at once — header, content, tab bar, profile card and detail sheets — without leaving the current tab or closing the card. The first use on a device SHALL be light. The choice SHALL be kept on the device and applied when the app is reopened and after signing out and in again. When the choice cannot be stored, it SHALL still apply until the app is closed; when the stored choice cannot be read, the app SHALL open light. The sign-in form and the session check MUST always be light. Both themes MUST meet WCAG 2.1 AA contrast.

#### Scenario: First use is light

- **WHEN** a manager signs in on a device where no theme was chosen
- **THEN** the signed-in app is light and "Modo escuro" reports itself off

#### Scenario: Switching to dark

- **WHEN** the manager is on Risco, opens the profile card and turns on "Modo escuro"
- **THEN** the app turns dark, "Modo escuro" reports itself on, the card stays open and Risco stays selected

#### Scenario: Choice kept on reopening

- **WHEN** the manager turned on "Modo escuro" and the app is closed and opened again with the session restored
- **THEN** the signed-in app opens dark

#### Scenario: Sign-in stays light

- **WHEN** "Modo escuro" is on and the manager signs out
- **THEN** the sign-in form is light, and after signing in again the signed-in app is dark

#### Scenario: Choice cannot be stored

- **WHEN** the manager turns on "Modo escuro" and the device storage refuses the write
- **THEN** the app turns dark and stays dark until it is closed

#### Scenario: Stored choice cannot be read

- **WHEN** the app opens and the stored theme cannot be read
- **THEN** the signed-in app is light
