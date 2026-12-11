## ADDED Requirements

### Requirement: Band filter

Above the list, a filter SHALL offer "Todos", "Alto" and "Médio", in that order, each showing how many customers of the current list it holds; "Todos" SHALL be chosen when the list is first shown. Choosing "Alto" SHALL show only the `HIGH` customers and "Médio" only the `MEDIUM` ones, in the order received. The filter SHALL be exposed as a tab list, each option with the tab role, the accessible name "<label>: <count>" and the selected state on the chosen option. The filter SHALL stay in view while the list scrolls, and SHALL keep its choice when the list is refreshed and when the tab returns to view. When the chosen band has no customer, the list SHALL show "Nenhum cliente em risco alto." or "Nenhum cliente em risco médio.". The filter MUST NOT be shown while loading, on the error screen, or when no customer is at high or medium risk.

#### Scenario: Counts of each option

- **WHEN** the server returns two `HIGH` customers and three `MEDIUM` customers
- **THEN** the filter shows "Todos" 5, "Alto" 2 and "Médio" 3, and "Todos" is selected

#### Scenario: Choosing a band

- **WHEN** the list holds `HIGH` and `MEDIUM` customers and the manager chooses "Alto"
- **THEN** only the `HIGH` customers are shown, in the order received, and "Alto: 2" reports itself selected

#### Scenario: Choice kept on refresh

- **WHEN** "Médio" is chosen and a refresh returns a new list
- **THEN** "Médio" stays selected and only the `MEDIUM` customers of the new list are shown

#### Scenario: Band without customers

- **WHEN** the server returns only `HIGH` customers and the manager chooses "Médio"
- **THEN** "Nenhum cliente em risco médio." is shown and "Médio" shows 0

#### Scenario: No filter without customers

- **WHEN** no customer is at high or medium risk
- **THEN** "Nenhum cliente em risco alto ou médio." is shown and no filter is shown

### Requirement: Customer detail

Each customer of the list SHALL be a button whose accessible name holds all its visible text (customer, band, reason, seller, last purchase and a different calculation date), with a hint stating that it opens the customer's details. Choosing it SHALL open a detail sheet titled with the customer name, with "Código <code>" and the segment below the title when the portal returns them, the band in text and the main reason, and the rows "Vendedor" (the seller, or "Sem vendedor"), "Última compra" (dd/MM/yyyy as a calendar date, or "Nenhuma"), "Faturamento em 12 meses" (reais with cents, as "R$ 184.320,50", per RN-13), "Último contato" ("dd/MM/yyyy, por <name>", or "Nenhum registrado") and "Risco calculado em" (dd/MM/yyyy in the device's time zone). A row whose field the portal did not return, or returned in another shape, SHALL be left out (code, segment, revenue) or show its absence (contact), and MUST NOT make the list fail. The churn probability MUST NOT be shown. The sheet SHALL close by dragging it down, by "Fechar", by a tap outside it, by the system back action and by Esc on web, leaving the list, its filter and its scroll position as they were. On Android and iOS, opening the sheet SHALL move the screen-reader focus to its title.

#### Scenario: Opening a customer

- **WHEN** the manager chooses "Elétrica Boa Viagem", code "C-0107", segment "Varejo", `HIGH` with reason "Não compra há 75 dias", seller "Patrícia Lima", last purchase 2026-09-23, revenue of 18432000 cents, last contact on 2026-12-01 by "Lucas Andrade", calculated on 2026-12-07
- **THEN** a sheet shows "Elétrica Boa Viagem", "Código C-0107 · Varejo", "Risco alto", "Não compra há 75 dias", "Vendedor" "Patrícia Lima", "Última compra" "23/09/2026", "Faturamento em 12 meses" "R$ 184.320,50", "Último contato" "01/12/2026, por Lucas Andrade" and "Risco calculado em" "07/12/2026"

#### Scenario: Card name holds its visible text

- **WHEN** the list shows "Elétrica Boa Viagem", `HIGH`, reason "Não compra há 75 dias", seller "Patrícia Lima", last purchase 2026-09-23
- **THEN** its button is named "Elétrica Boa Viagem. Risco alto. Não compra há 75 dias. Patrícia Lima. Última compra em 23/09/2026"

#### Scenario: Customer without purchases, contact or extra fields

- **WHEN** the chosen customer has no last purchase, no contact, and the portal returned no code, segment or revenue
- **THEN** the sheet shows "Última compra" "Nenhuma" and "Último contato" "Nenhum registrado", and no code, segment or "Faturamento em 12 meses"

#### Scenario: Odd extra field does not fail the list

- **WHEN** the server returns a customer whose `revenue12mCents` is a text
- **THEN** the list is shown and that customer's sheet has no "Faturamento em 12 meses" row

#### Scenario: No probability

- **WHEN** the server returns a customer with `probability` 0.9 and the manager opens it
- **THEN** no percentage or probability is shown in the list or in the sheet

#### Scenario: Closing keeps the list

- **WHEN** "Alto" is chosen, the manager opens a customer and chooses "Fechar"
- **THEN** the sheet closes and the list shows the same `HIGH` customers with "Alto" selected

#### Scenario: Back closes the sheet

- **WHEN** a customer sheet is open and the manager uses the system back action
- **THEN** the sheet closes and the Risco tab stays selected

## MODIFIED Requirements

### Requirement: Refreshing the list

Pulling the list down, or pressing the refresh button at the right of the screen header, SHALL request it again from the portal backend and replace the rows with the new answer. While a request runs, the refresh button SHALL spin, SHALL be disabled and SHALL report itself busy, so that a second press sends no request. On the error screen, the refresh button SHALL retry like "Tentar novamente". When a refresh fails with a server or contract error while a list is on screen, that list SHALL stay and a notice SHALL state the failure reason followed by "Mostrando dados de dd/MM/yyyy às HH:mm", the fetch time of the list on screen.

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
- **THEN** the previous rows stay and the notice "O servidor não conseguiu responder corretamente. Tente novamente em instantes. Mostrando dados de 08/12/2026 às 09:00" is shown, with the fetch time of those rows

### Requirement: Churn-risk list without connectivity

When the list cannot reach the server or gets no answer in time, the last list fetched on the device SHALL be shown with the notice "Não foi possível atualizar agora. Mostrando dados de <date and time>" (the PRD text), where `<date and time>` is the fetch time, always as `dd/MM/yyyy às HH:mm`, even when it was fetched on the current day. The notice SHALL be announced to assistive technologies. Without a stored list, the failure reason "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." and "Tentar novamente" SHALL be shown. A later successful request SHALL remove the notice.

#### Scenario: Offline with a list fetched today

- **WHEN** the list was fetched today, 08/12/2026, at 14:32 and is opened again without connectivity
- **THEN** the same rows are shown with "Não foi possível atualizar agora. Mostrando dados de 08/12/2026 às 14:32"

#### Scenario: Offline with a list fetched on an earlier day

- **WHEN** the list was fetched on 07/12/2026 at 18:05 and is opened on 08/12/2026 without connectivity
- **THEN** the rows are shown with "Não foi possível atualizar agora. Mostrando dados de 07/12/2026 às 18:05"

#### Scenario: Refresh without connectivity

- **WHEN** the list is shown and a refresh cannot reach the server
- **THEN** the last fetched rows stay with the offline notice and its fetch date and time

#### Scenario: Offline without a stored list

- **WHEN** the list has never been fetched on the device and the request cannot reach the server
- **THEN** "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." and "Tentar novamente" are shown

#### Scenario: Connectivity returns

- **WHEN** the offline notice is shown and a refresh succeeds
- **THEN** the notice disappears and the new rows are shown
