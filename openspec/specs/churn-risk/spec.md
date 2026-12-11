# churn-risk Specification

## Purpose

Lets the sales manager follow, from the phone and even without connectivity, the customers at high or medium risk of churn, each with seller, band, main reason and calculation date, read only from the portal backend.

## Requirements

### Requirement: Churn-risk list content

The list SHALL be requested from the portal backend at `GET /api/v1/churn-risk` with the session credential as a Bearer token, and never from any other host (RN-14). It SHALL show the customers in the order received, each with the customer name, the seller name ("Sem vendedor" when the customer has no seller), the band as the text "Risco alto" for `HIGH` or "Risco médio" for `MEDIUM`, and the main reason. The band MUST be identified by its text, not only by color. Above the list, the date of the latest calculation SHALL be shown as "Calculado em dd/MM/yyyy" (RN-20); a row whose own calculation date falls on a different day SHALL show "Calculado em dd/MM/yyyy" for that row. Calculation dates are shown in the device's time zone. Each row SHALL show the customer's last purchase as "Última compra em dd/MM/yyyy", read as a calendar date without time-zone conversion, and SHALL omit it when the customer has no purchase.

#### Scenario: Rows with customer, seller, band and reason

- **WHEN** the server returns a `HIGH` customer "Elétrica Boa Viagem" of seller "Patrícia Lima" with reason "Não compra há 75 dias", followed by a `MEDIUM` customer
- **THEN** the rows appear in that order, the first showing "Elétrica Boa Viagem", "Patrícia Lima", "Risco alto" and "Não compra há 75 dias", and the second showing "Risco médio"

#### Scenario: Request goes to the portal backend with the credential

- **WHEN** the list is requested
- **THEN** a single `GET` is sent to the configured portal API base URL at `/api/v1/churn-risk` with `Authorization: Bearer <credential>`

#### Scenario: Customer without seller

- **WHEN** a returned customer has no seller
- **THEN** its row shows "Sem vendedor"

#### Scenario: Calculation date at the top

- **WHEN** the latest calculation happened on 07/12/2026
- **THEN** "Calculado em 07/12/2026" is shown above the list and rows calculated on that day show no date of their own

#### Scenario: Last purchase date

- **WHEN** a returned customer last purchased on 2026-09-23
- **THEN** its row shows "Última compra em 23/09/2026"

#### Scenario: Customer without purchases

- **WHEN** a returned customer has no last purchase date
- **THEN** its row shows no "Última compra" text

#### Scenario: Row calculated on another day

- **WHEN** the latest calculation happened on 07/12/2026 and one row was calculated on 30/11/2026
- **THEN** that row shows "Calculado em 30/11/2026"

### Requirement: Loading, empty and error states

While the first answer is pending, the list SHALL show only a loading indicator announced as "Carregando clientes em risco…". When no customer is at high or medium risk, it SHALL show "Nenhum cliente em risco alto ou médio." and, when the risk has never been calculated, "O risco de churn ainda não foi calculado.". When the list cannot be obtained and nothing is on screen, it SHALL show the failure reason and a "Tentar novamente" action that requests the list again. A response outside the expected shape MUST be treated as a failure, never shown partially.

#### Scenario: Loading

- **WHEN** the list request is pending
- **THEN** only the indicator announced as "Carregando clientes em risco…" is shown

#### Scenario: No customer at risk

- **WHEN** the server answers with no customers and a calculation date
- **THEN** "Nenhum cliente em risco alto ou médio." is shown

#### Scenario: Risk never calculated

- **WHEN** the server answers with no customers and no calculation date
- **THEN** "O risco de churn ainda não foi calculado." is shown

#### Scenario: Server error without a list on screen

- **WHEN** the server answers `500` and no list is on screen
- **THEN** "O servidor não conseguiu responder corretamente. Tente novamente em instantes." and "Tentar novamente" are shown, and no stored copy is presented

#### Scenario: Response outside the contract

- **WHEN** the server answers `200` with a body missing `items`
- **THEN** the failure reason and "Tentar novamente" are shown and no row is shown

#### Scenario: Retry after an error

- **WHEN** an error is shown and the manager chooses "Tentar novamente" after the server recovers
- **THEN** the list is requested again and the rows are shown

### Requirement: Refreshing the list

Pulling the list down, or pressing the refresh button at the right of the screen header, SHALL request it again from the portal backend and replace the rows with the new answer. While a request runs, the refresh button SHALL spin, SHALL be disabled and SHALL report itself busy, so that a second press sends no request. On the error screen, the refresh button SHALL retry like "Tentar novamente". When a refresh fails with a server or contract error while a list is on screen, that list SHALL stay and a notice SHALL state the failure reason.

#### Scenario: Pull to refresh

- **WHEN** the list is shown and the manager pulls it down
- **THEN** a new request is sent to `/api/v1/churn-risk` and the rows of the new answer replace the previous ones

#### Scenario: Refresh button

- **WHEN** the list is shown and the manager presses "Atualizar lista" in the header
- **THEN** a new request is sent to `/api/v1/churn-risk` and the rows of the new answer replace the previous ones

#### Scenario: Refresh button while a request runs

- **WHEN** a refresh started by the button or by pulling the list is still running
- **THEN** the "Atualizar lista" button is disabled and busy, a second press sends no request, and the button is enabled again when the answer arrives

#### Scenario: Refresh button on the error screen

- **WHEN** the error screen with "Tentar novamente" is shown and the manager presses "Atualizar lista"
- **THEN** the list is requested again and its rows are shown when the request succeeds

#### Scenario: Refresh fails with a server error

- **WHEN** the list is shown and a refresh is answered `500`
- **THEN** the previous rows stay and the notice "O servidor não conseguiu responder corretamente. Tente novamente em instantes." is shown

### Requirement: Churn-risk list without connectivity

When the list cannot reach the server or gets no answer in time, the last list fetched on the device SHALL be shown with the notice "Sem conexão. Mostrando dados de <time>", where `<time>` is the fetch time as `HH:mm` when it was fetched on the current day, or `dd/MM às HH:mm` otherwise. The notice SHALL be announced to assistive technologies. Without a stored list, the failure reason "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." and "Tentar novamente" SHALL be shown. A later successful request SHALL remove the notice.

#### Scenario: Offline with a list fetched today

- **WHEN** the list was fetched today at 14:32 and is opened again without connectivity
- **THEN** the same rows are shown with "Sem conexão. Mostrando dados de 14:32"

#### Scenario: Offline with a list fetched on an earlier day

- **WHEN** the list was fetched on 07/12 at 18:05 and is opened on 08/12 without connectivity
- **THEN** the rows are shown with "Sem conexão. Mostrando dados de 07/12 às 18:05"

#### Scenario: Refresh without connectivity

- **WHEN** the list is shown and a refresh cannot reach the server
- **THEN** the last fetched rows stay with the "Sem conexão" notice and its fetch time

#### Scenario: Offline without a stored list

- **WHEN** the list has never been fetched on the device and the request cannot reach the server
- **THEN** "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." and "Tentar novamente" are shown

#### Scenario: Connectivity returns

- **WHEN** the "Sem conexão" notice is shown and a refresh succeeds
- **THEN** the notice disappears and the new rows are shown

### Requirement: Session rejected while reading the list

When the list request is answered with `401`, the app SHALL end the local session with the expired-session outcome and show the sign-in form with "Sua sessão expirou. Entre novamente.".

#### Scenario: Expired session on the list

- **WHEN** the list request is answered `401`
- **THEN** the sign-in form shows "Sua sessão expirou. Entre novamente.", no credential, identity or cached list remains, and the back action does not reveal the list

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
