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

Each customer of the list SHALL be a button whose accessible name holds all its visible text (customer, band, reason, seller, last purchase and a different calculation date), with a hint stating that it opens the customer's details. Choosing it SHALL open a detail sheet titled with the customer name, with "Código <code>" and the segment below the title when the portal returns them, the band in text and the main reason, and the rows "Vendedor" (the seller, or "Sem vendedor"), "Última compra" (dd/MM/yyyy as a calendar date, or "Nenhuma"), "Faturamento em 12 meses" (whole reais, as "R$ 184.320"), "Último contato" ("dd/MM/yyyy, por <name>", or "Nenhum registrado") and "Risco calculado em" (dd/MM/yyyy in the device's time zone). A row whose field the portal did not return, or returned in another shape, SHALL be left out (code, segment, revenue) or show its absence (contact), and MUST NOT make the list fail. The churn probability MUST NOT be shown. The sheet SHALL close by dragging it down, by "Fechar", by a tap outside it, by the system back action and by Esc on web, leaving the list, its filter and its scroll position as they were. On Android and iOS, opening the sheet SHALL move the screen-reader focus to its title.

#### Scenario: Opening a customer

- **WHEN** the manager chooses "Elétrica Boa Viagem", code "C-0107", segment "Varejo", `HIGH` with reason "Não compra há 75 dias", seller "Patrícia Lima", last purchase 2026-09-23, revenue of 18432000 cents, last contact on 2026-12-01 by "Lucas Andrade", calculated on 2026-12-07
- **THEN** a sheet shows "Elétrica Boa Viagem", "Código C-0107 · Varejo", "Risco alto", "Não compra há 75 dias", "Vendedor" "Patrícia Lima", "Última compra" "23/09/2026", "Faturamento em 12 meses" "R$ 184.320", "Último contato" "01/12/2026, por Lucas Andrade" and "Risco calculado em" "07/12/2026"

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
