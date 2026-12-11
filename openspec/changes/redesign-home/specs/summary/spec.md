## MODIFIED Requirements

### Requirement: Display weekly commercial summary on the manager home screen

When a manager is signed in, the application MUST fetch `GET /api/v1/dashboard/summary` with the session Bearer token and display the weekly revenue, comparison against the previous week, overdue customer count and total amount, churn-risk high and medium counts, and per-seller revenue breakdown formatted in Brazilian Portuguese (`pt-BR`) and Brazilian Reais (`R$`). Every amount MUST be shown in reais with cents, as `R$ 1.234,56` (`-R$ 1.234,56` when negative), per RN-13, converted from the API's integer cents.

#### Scenario: Summary loads successfully from the portal API

- **WHEN** the signed-in manager opens the home screen and `GET /api/v1/dashboard/summary` returns `200` with revenue, overdue, and churn-risk data
- **THEN** the screen MUST display the weekly revenue in BRL, the percentage variation against the previous week, the overdue customer count and overdue BRL total, the `alto` and `médio` churn-risk counts, each seller's revenue in BRL, and the last-updated time (`Atualizado às HH:mm`, or `Atualizado em dd/MM às HH:mm` when the data was fetched on another day).

#### Scenario: Previous week has zero baseline

- **WHEN** `GET /api/v1/dashboard/summary` returns `revenue.changePct` as `null`
- **THEN** the revenue card MUST display the neutral message `Sem base na semana anterior` instead of a percentage or `NaN`.

#### Scenario: Loading state is shown while fetching the initial summary

- **WHEN** the home screen mounts and the initial summary request is still in flight
- **THEN** the screen MUST show an accessible loading indicator named `Carregando os números da semana…` before data arrives.

### Requirement: Explicit refresh button updates the summary from the portal API

The home screen MUST provide an explicit `Atualizar` button in the frame's header that re-fetches `GET /api/v1/dashboard/summary` from the portal API without calling any external ERP directly.

#### Scenario: Manager taps Atualizar to refresh numbers

- **WHEN** the manager presses the `Atualizar` button and the backend returns updated summary numbers
- **THEN** the screen MUST display the updated numbers and updated timestamp
- **AND** the request MUST target `/api/v1/dashboard/summary` with the `Authorization: Bearer` header.

#### Scenario: Refresh button shows a busy state while a refresh is in progress

- **WHEN** a refresh request is in flight after pressing `Atualizar`
- **THEN** the button MUST be marked busy and a second press MUST NOT send another request until the first one settles.

#### Scenario: Refresh fails while data is on screen

- **WHEN** a refresh fails with a server error and the screen already shows data
- **THEN** the screen MUST keep showing that data
- **AND** MUST display the notice `Não foi possível atualizar agora. Tente novamente.`

### Requirement: Offline fallback with cached summary and warning banner

The summary loader MUST use the shared offline cache helper (`fetchWithCache`) so that when the portal API is unreachable and a cached copy exists, the screen displays the last saved numbers alongside a visible warning notice showing when those numbers were saved.

#### Scenario: Network fails after a prior successful load

- **WHEN** the summary was previously loaded and a subsequent fetch fails due to a network error
- **THEN** the screen MUST keep displaying the cached numbers
- **AND** MUST display the notice `Não foi possível atualizar agora. Mostrando dados de <date and time>`, where `<date and time>` is always `dd/MM/yyyy às HH:mm`, even when the snapshot is from today
- **AND** MUST NOT repeat the same time in the status line below the revenue card.

#### Scenario: Response outside the contract

- **WHEN** the portal answers the summary or a historical week with a body outside the expected contract
- **THEN** the body MUST NOT be stored in the offline cache
- **AND** the screen MUST treat it as a failed load instead of rendering it.

#### Scenario: Network fails with no cached copy available

- **WHEN** the initial fetch fails due to a network or server error and no cached copy exists
- **THEN** the screen MUST display a clear Portuguese error state with a retry action (`Tentar novamente`).

## ADDED Requirements

### Requirement: Início lives inside the app frame

The home MUST be shown inside the signed-in frame: the header with the title `Início` and the `Atualizar` action, and the tab bar. It MUST NOT draw a bar of its own, and `Sair` MUST be offered on the profile card, not on the home. Choosing the `Início` tab while another week is shown MUST bring the screen back to the current week.

#### Scenario: Home shows the frame and no bar of its own

- **WHEN** the manager signs in and the summary loads
- **THEN** the header MUST show the title `Início`, the `Atualizar` action and the manager's avatar
- **AND** the tab bar MUST mark `Início` as the current tab
- **AND** the scrolling content MUST NOT contain a `Sair` button.

#### Scenario: Manager signs out from the profile card

- **WHEN** the manager opens the profile card from the avatar and presses `Sair`
- **THEN** the session MUST end and the sign-in screen MUST be shown.

#### Scenario: Início tab returns to the current week

- **WHEN** a past week is shown and the manager presses the `Início` tab
- **THEN** the revenue card MUST show the current week again.

### Requirement: Pull to refresh with the plug

Pulling the home down from its top MUST refresh the summary with the same plug indicator as Risco and Avisos, and MUST NOT use the platform's own refresh control.

#### Scenario: Manager pulls down to refresh

- **WHEN** the manager pulls the home down past the threshold and releases
- **THEN** the app MUST re-fetch the summary from the portal and show the updated numbers
- **AND** the plug indicator MUST be marked busy until the request settles.

### Requirement: Revenue card with week selector and variation

The revenue card MUST show the date range of the shown week between previous and next arrows with touch targets of at least 44 points, the weekly revenue in reais with cents (`R$ 385.614,27`, RN-13), and the variation against the previous week.

#### Scenario: Revenue dropped against the previous week

- **WHEN** the shown week has `changePct` below zero
- **THEN** the card MUST show the variation with a sign and the words `vs semana anterior`, marked as a drop.

#### Scenario: Revenue rose against the previous week

- **WHEN** the shown week has `changePct` above zero
- **THEN** the card MUST show the variation with a plus sign and the words `vs semana anterior`, marked as a rise.

#### Scenario: Revenue is equal to the previous week

- **WHEN** the shown week has `changePct` equal to zero
- **THEN** the card MUST show `Igual à semana anterior` instead of a percentage.

#### Scenario: Next arrow is unavailable on the current week

- **WHEN** the current week is shown
- **THEN** the next-week arrow MUST be disabled and the previous-week arrow MUST be enabled.

#### Scenario: Arrows are unavailable while a week loads

- **WHEN** a past week is being fetched
- **THEN** both arrows MUST be disabled until the request settles.

### Requirement: Revenue chart of the last 8 weeks

Under the figures, the revenue card MUST show a chart of the last 8 weeks, the seven closed ones and the running one, read from the portal's weekly revenue. The bars MUST start from zero, the week shown in the card MUST be highlighted, and the chart MUST be a single image for screen readers whose label lists the 8 weeks with their totals and marks the current one.

#### Scenario: Chart lists the 8 weeks for screen readers

- **WHEN** the summary and the history have loaded
- **THEN** the chart MUST be exposed as an image named `Faturamento das últimas 8 semanas` followed by 8 entries, each with its date range and its total in reais with cents, the running week marked `(semana atual)`.

#### Scenario: Chart is loading

- **WHEN** the summary has loaded and the history is still in flight
- **THEN** the chart MUST show quiet placeholder bars and the revenue card MUST already show the current week's figures.

#### Scenario: A week of the history fails

- **WHEN** one history week answers with a server error
- **THEN** that week MUST read `sem dados` in the chart's label and the rest of the screen MUST keep working.

#### Scenario: Touching a bar reads the week without changing the card

- **WHEN** the manager touches or drags along the chart
- **THEN** a reading MUST name the touched week and its total in reais with cents
- **AND** the week shown in the revenue card MUST NOT change.

#### Scenario: A history week answers 401

- **WHEN** a history week answers `401`
- **THEN** the local session MUST end and the manager MUST be returned to the sign-in screen with the expiration notice.

### Requirement: Past week status and return to the current week

When a week other than the current one is shown, the screen MUST say that the overdue and risk counts are the current ones and MUST offer a `Semana atual` link that returns to the current week.

#### Scenario: Past week shows the current-indicators line

- **WHEN** the manager goes to the previous week
- **THEN** the status line below the revenue card MUST include `Indicadores atuais`
- **AND** a `Semana atual` button MUST be available.

#### Scenario: Semana atual link returns to the current week

- **WHEN** the manager presses `Semana atual`
- **THEN** the card MUST show the current week and the link MUST disappear.

### Requirement: Risk card opens the Risco tab

The risk card MUST be a button named with the high and medium counts that opens the `Risco` tab, and the overdue card MUST be informative only.

#### Scenario: Manager opens Risco from the risk card

- **WHEN** the manager presses the risk card
- **THEN** the `Risco` tab MUST be shown and marked as the current tab.

#### Scenario: Overdue card does not navigate

- **WHEN** the manager presses the overdue card
- **THEN** the `Início` tab MUST remain the current tab.

### Requirement: Seller breakdown follows the shown week

The `Por vendedor` list MUST show the sellers and revenue of the week shown in the revenue card.

#### Scenario: Sellers of a past week

- **WHEN** the manager selects a previous week
- **THEN** the list MUST show that week's sellers and their revenue in reais with cents instead of the current week's.

### Requirement: Reduced motion is respected

When the device asks for reduced motion, the entrance of the home (figures counting up, bars growing, cards rising) MUST NOT animate, and the final values MUST be shown at once.

#### Scenario: Figures appear at once with reduced motion

- **WHEN** reduced motion is on and the summary loads
- **THEN** the revenue MUST be shown with its final value on the first render of the loaded screen.

## REMOVED Requirements

### Requirement: Match the prototype layout and support pull-to-refresh

**Reason**: The S3-03 layout drew its own header, a bottom bar with `Sair` and unavailable entries, and used the platform's refresh control; the app now has a frame with tabs, `Sair` on the profile card and the plug pull.
**Migration**: The frame, `Sair` on the profile card and the return to the current week are covered by "Início lives inside the app frame"; the pull by "Pull to refresh with the plug".
