## ADDED Requirements

### Requirement: Churn-risk tab

The churn-risk list SHALL be the "Risco" tab of the signed-in app, with the title "Clientes em risco". The system back action from the list SHALL show Início. Each time the tab returns to view, the list SHALL be requested again in the background, keeping the rows on screen until the answer arrives. Without a signed-in session, the list MUST NOT be shown and the app SHALL lead to the sign-in form.

#### Scenario: Manager opens the list from the tab bar

- **WHEN** a signed-in manager chooses the "Risco" tab
- **THEN** the churn-risk list is requested and its title "Clientes em risco" is shown

#### Scenario: Back from the list shows Início

- **WHEN** the manager is on the churn-risk list and uses the back action
- **THEN** Início is shown with "Olá, <first name>" in the header

#### Scenario: Returning to the tab refreshes in the background

- **WHEN** the list was shown, the manager chooses "Início" and then "Risco" again
- **THEN** the list is requested again while the rows already shown stay on screen, without the loading state

#### Scenario: List without a session

- **WHEN** the churn-risk list is opened without a stored session
- **THEN** no list request is sent and the sign-in form is shown

## REMOVED Requirements

### Requirement: Opening the churn-risk list

**Reason**: The list is no longer opened by a button on the home and pushed over it; it is a tab of the signed-in frame.
**Migration**: See "Churn-risk tab" in this capability and "Tabs of the signed-in app" and "Back behaviour of the tabs" in `app-frame`.
