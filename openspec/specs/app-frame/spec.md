# app-frame Specification

## Purpose

Gives the signed-in manager one stable frame around every area of the app: tabs to move between areas, a header that says where she is, and the account actions in one place.

## Requirements

### Requirement: Tabs of the signed-in app

A signed-in manager SHALL see a tab bar with the tabs "Início" and "Risco", in that order, each with an icon and its visible label. The tab bar SHALL be exposed as a tab list, each tab with the tab role, its label as accessible name, and the selected state on the active tab. Choosing a tab SHALL show that area; choosing the active tab again SHALL keep it. Início SHALL be the tab shown after signing in and after restoring a session. Without a signed-in manager, the tab bar MUST NOT be shown.

#### Scenario: Tabs after signing in

- **WHEN** Fernanda Cavalcanti signs in
- **THEN** the tabs "Início" and "Risco" are shown, and "Início" is selected

#### Scenario: Changing tab

- **WHEN** the manager chooses "Risco"
- **THEN** the churn-risk list is shown and "Risco" is the selected tab

#### Scenario: Sign-in form has no tabs

- **WHEN** the sign-in form is shown
- **THEN** no tab bar is shown

### Requirement: Tab content is kept

Each tab SHALL keep its content after it is first shown: returning to a tab MUST show the same content, scroll position and choices the manager left there, without showing the loading state again. Each area states in its own capability whether it refreshes in the background when its tab returns to view.

#### Scenario: Returning to the list

- **WHEN** the manager scrolls the churn-risk list, chooses "Início" and then "Risco" again
- **THEN** the list is shown at the same scroll position, without the loading state

### Requirement: Back behaviour of the tabs

The system back action from any tab other than Início SHALL show Início. From Início, the system back action SHALL leave the app as the platform does.

#### Scenario: Back from Risco

- **WHEN** the manager is on "Risco" and uses the system back action
- **THEN** Início is shown and "Início" is the selected tab

### Requirement: Frame header

The header SHALL show "Olá, <first name>", the first word of the name returned by the server, above the title of the active tab ("Início" or "Clientes em risco"). The title SHALL be exposed as a header. When the active area offers a header action, the header SHALL show it next to the avatar. Content MUST respect the device's safe areas.

#### Scenario: Header on Início

- **WHEN** Fernanda Cavalcanti is on Início
- **THEN** the header shows "Olá, Fernanda" and the title "Início"

#### Scenario: Header on Risco

- **WHEN** the manager chooses "Risco"
- **THEN** the header shows the title "Clientes em risco" and the "Atualizar lista" action

### Requirement: Profile card

The header SHALL show the manager's initials (first and last word of the name) as a button with the accessible name "Perfil de <full name>" and an expanded state. Choosing it SHALL open a card with the full name, the role ("Gerente" for a manager) and a "Sair" button. A tap outside the card, the system back action and Esc on web SHALL close it without signing out.

#### Scenario: Opening the profile

- **WHEN** Fernanda Cavalcanti chooses "Perfil de Fernanda Cavalcanti"
- **THEN** a card shows "Fernanda Cavalcanti", "Gerente" and "Sair", and the profile button reports it is expanded

#### Scenario: Closing the profile

- **WHEN** the profile card is open and the manager uses the system back action
- **THEN** the card closes and the manager stays signed in on the same tab

### Requirement: Wide screens

On a window wider than 600 points the frame SHALL be a centred column no wider than 600 points, and the space around it SHALL keep the header's background.

#### Scenario: Desktop browser

- **WHEN** the signed-in app is shown in a window 1280 points wide
- **THEN** the header, content and tab bar are no wider than 600 points and centred

### Requirement: Reduced motion in the frame

When the device asks for reduced motion, changing tab, opening or closing the profile card and the frame's appearance after sign-in SHALL happen without movement, showing the final state at once.

#### Scenario: Tab change with reduced motion

- **WHEN** the device asks for reduced motion and the manager chooses "Risco"
- **THEN** the list is shown in its final position without a slide

### Requirement: Off-screen tabs are not reachable

A tab that is not shown MUST NOT be announced by assistive technology and, on web, MUST NOT receive keyboard focus.

#### Scenario: Keyboard on web

- **WHEN** the manager is on Início on web and moves the focus with the keyboard
- **THEN** no control of the hidden Risco tab receives focus
