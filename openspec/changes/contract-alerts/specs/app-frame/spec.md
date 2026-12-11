## MODIFIED Requirements

### Requirement: Tabs of the signed-in app

A signed-in manager SHALL see a tab bar with the tabs "Início", "Risco" and "Avisos", in that order, each with an icon and its visible label. The tab bar SHALL be exposed as a tab list, each tab with the tab role, its label as accessible name, and the selected state on the active tab. Choosing a tab SHALL show that area; choosing the active tab again SHALL keep it. Início SHALL be the tab shown after signing in and after restoring a session. Without a signed-in manager, the tab bar MUST NOT be shown.

#### Scenario: Tabs after signing in

- **WHEN** Fernanda Cavalcanti signs in
- **THEN** the tabs "Início", "Risco" and "Avisos" are shown, and "Início" is selected

#### Scenario: Changing tab

- **WHEN** the manager chooses "Risco"
- **THEN** the churn-risk list is shown and "Risco" is the selected tab

#### Scenario: Choosing Avisos

- **WHEN** the manager chooses "Avisos"
- **THEN** the contract alerts are shown and "Avisos" is the selected tab

#### Scenario: Sign-in form has no tabs

- **WHEN** the sign-in form is shown
- **THEN** no tab bar is shown

### Requirement: Frame header

The header SHALL show "Olá, <first name>", the first word of the name returned by the server, above the title of the active tab ("Início", "Clientes em risco" or "Avisos"). The title SHALL be exposed as a header. When the active area offers a header action, the header SHALL show it next to the avatar. Content MUST respect the device's safe areas.

#### Scenario: Header on Início

- **WHEN** Fernanda Cavalcanti is on Início
- **THEN** the header shows "Olá, Fernanda" and the title "Início"

#### Scenario: Header on Risco

- **WHEN** the manager chooses "Risco"
- **THEN** the header shows the title "Clientes em risco" and the "Atualizar lista" action

#### Scenario: Header on Avisos

- **WHEN** the manager chooses "Avisos"
- **THEN** the header shows the title "Avisos" and the "Atualizar avisos" action
