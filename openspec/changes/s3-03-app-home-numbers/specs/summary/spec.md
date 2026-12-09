# Capability: summary

## ADDED Requirements

### Requirement: Display weekly commercial summary on the manager home screen

When a manager is signed in, the application MUST fetch `GET /api/v1/dashboard/summary` with the session Bearer token and display the weekly revenue, comparison against the previous week, overdue customer count and total amount, churn-risk high and medium counts, and per-seller revenue breakdown formatted in Brazilian Portuguese (`pt-BR`) and Brazilian Reais (`R$`).

#### Scenario: Summary loads successfully from the portal API

- **WHEN** the signed-in manager opens the home screen and `GET /api/v1/dashboard/summary` returns `200` with revenue, overdue, and churn-risk data
- **THEN** the screen MUST display the weekly revenue in BRL, the percentage variation against the previous week, the overdue customer count and overdue BRL total, the `alto` and `médio` churn-risk counts, each seller's revenue in BRL, and the last-updated time (`atualizado às HH:mm`, or `atualizado em dd/MM às HH:mm` when the data was fetched on another day).

#### Scenario: Previous week has zero baseline

- **WHEN** `GET /api/v1/dashboard/summary` returns `revenue.changePct` as `null`
- **THEN** the revenue card MUST display a neutral baseline message instead of a percentage or `NaN`.

#### Scenario: Loading state is shown while fetching the initial summary

- **WHEN** the home screen mounts and the initial summary request is still in flight
- **THEN** the screen MUST show an accessible loading indicator before data arrives.

### Requirement: Explicit refresh button updates the summary from the portal API

The home screen MUST provide an explicit `Atualizar` button that re-fetches `GET /api/v1/dashboard/summary` from the portal API without calling any external ERP directly.

#### Scenario: Manager taps Atualizar to refresh numbers

- **WHEN** the manager presses the `Atualizar` button and the backend returns updated summary numbers
- **THEN** the screen MUST display the updated numbers and updated timestamp
- **AND** the request MUST target `/api/v1/dashboard/summary` with the `Authorization: Bearer` header.

#### Scenario: Refresh button disables while a refresh is in progress

- **WHEN** a refresh request is in flight after pressing `Atualizar`
- **THEN** the button MUST indicate a loading state and prevent duplicate concurrent submissions until the request settles.

### Requirement: Offline fallback with cached summary and warning banner

The summary loader MUST use the shared offline cache helper (`fetchWithCache`) so that when the portal API is unreachable and a cached copy exists, the screen displays the last saved numbers alongside a visible warning banner showing when those numbers were saved.

#### Scenario: Network fails after a prior successful load

- **WHEN** the summary was previously loaded and a subsequent fetch fails due to a network error
- **THEN** the screen MUST keep displaying the cached numbers
- **AND** MUST display an offline warning banner including the timestamp of the cached snapshot, with the day (`dd/MM`) when the snapshot is not from today.

#### Scenario: Response outside the contract

- **WHEN** the portal answers the summary or a historical week with a body outside the expected contract
- **THEN** the body MUST NOT be stored in the offline cache
- **AND** the screen MUST treat it as a failed load instead of rendering it.

#### Scenario: Network fails with no cached copy available

- **WHEN** the initial fetch fails due to a network or server error and no cached copy exists
- **THEN** the screen MUST display a clear Portuguese error state with a retry action (`Tentar novamente`).

### Requirement: Session expiration on unauthorized summary response

If `GET /api/v1/dashboard/summary` responds with `401 Unauthorized`, the application MUST end the local session and notify the manager to sign in again.

#### Scenario: Summary request returns 401

- **WHEN** `GET /api/v1/dashboard/summary` returns HTTP `401`
- **THEN** the local session and cached data MUST be cleared
- **AND** the manager MUST be returned to the sign-in screen with an expiration notice.

### Requirement: Match the prototype layout and support pull-to-refresh

The signed-in home screen MUST show a fixed header with the DistriLux mark, manager greeting and initials, and a safe-area bottom bar with Início, Risco, Avisos, and Sair. It MUST use the design tokens matching the prototype palette.

#### Scenario: Manager scrolls and uses the bottom bar

- **WHEN** the manager scrolls the home content
- **THEN** the branded header and bottom bar remain visible
- **AND** Início returns to the current-week view, Sair ends the session, and entries with no implemented screen are shown as unavailable.

#### Scenario: Manager pulls to refresh on a native device

- **WHEN** the manager pulls down from the top of the home scroll area
- **THEN** the app re-fetches the displayed data from the portal and shows the existing refresh progress, timestamp and offline behavior as appropriate.

### Requirement: Select a historical revenue week

The manager MUST be able to select previous revenue weeks and return to the current week using the existing portal revenue data.

#### Scenario: Manager selects a previous week

- **WHEN** the manager selects a previous week
- **THEN** the displayed date range, weekly revenue, variation and seller breakdown use that week's real portal data
- **AND** the overdue and risk counts are identified as current indicators.

#### Scenario: Manager switches weeks without connectivity

- **WHEN** a previous week is selected while offline
- **THEN** only the cached revenue for the selected week may be shown, with its retrieval time, or an unavailable state if that week has no cached data.
