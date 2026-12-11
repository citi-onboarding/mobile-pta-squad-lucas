## Purpose

Warns the sales manager, from the phone and even without connectivity, about the contracts whose notice deadline has passed or is close (US-017), read only from the portal backend, and states plainly that the orders waiting in finance are not available yet.

## ADDED Requirements

### Requirement: Contract alerts content

The contracts SHALL be requested from the portal backend at `GET /api/v1/contracts` with the session credential as a Bearer token, and never from any other host. Only the contracts the backend classifies as `NOTICE_OVERDUE` or `NOTIFY_BY` SHALL be shown; the classification and the number of days to the deadline are the backend's and MUST NOT be recalculated on the device. The contracts SHALL be shown in two groups, in this order: "Prazo de aviso vencido" (`NOTICE_OVERDUE`), the most late first, and "Avisar até a data limite" (`NOTIFY_BY`), the closest deadline first; each group heading SHALL show how many contracts it holds, and a group without contracts MUST NOT be shown. Above the groups, a summary SHALL read "1 contrato pede ação" or "<n> contratos pedem ação". Each contract SHALL show the customer name, the contract number alone ("<number>", without the word "Contrato", so that the number fits in full on a small phone), the deadline read as a calendar date without time-zone conversion — "Avisar até dd/MM/yyyy" for a `NOTIFY_BY` contract (the status wording of RN-11) and "Data limite dd/MM/yyyy" for a `NOTICE_OVERDUE` one — and the relative time: "Venceu há <n> dias" when the deadline passed, "Vence hoje" on the deadline, "Faltam <n> dias" before it, with "1 dia" in the singular. The alert kind MUST be identified by its text, not only by colour. Each contract SHALL be a button whose accessible name holds the group, the contract, the customer, the deadline and the relative time.

#### Scenario: Overdue notices come first

- **WHEN** the server returns a `NOTIFY_BY` contract "CT-2026-014" of "Elétrica Boa Viagem" due in 12 days, a `NOTICE_OVERDUE` contract "CT-2026-003" of "Luz & Cia" 3 days late and a `NOTICE_OVERDUE` contract "CT-2026-007" 10 days late
- **THEN** "Prazo de aviso vencido" shows "CT-2026-007" then "CT-2026-003", "Avisar até a data limite" shows "CT-2026-014", and the summary reads "3 contratos pedem ação"

#### Scenario: Contract card content

- **WHEN** a `NOTICE_OVERDUE` contract "CT-2026-003" of "Luz & Cia" has the deadline 2026-12-06 and `daysUntilDeadline` -3
- **THEN** its card shows "Luz & Cia", "CT-2026-003", "Data limite 06/12/2026" and "Venceu há 3 dias"
- **AND** its accessible name still reads "Contrato CT-2026-003"

#### Scenario: Notify-by card reads its status per RN-11

- **WHEN** a `NOTIFY_BY` contract "CT-2026-014" has the deadline 2026-12-21 and `daysUntilDeadline` 12
- **THEN** its card shows "Avisar até 21/12/2026" and "Faltam 12 dias", and not "Data limite 21/12/2026"

#### Scenario: Relative time on the deadline and before it

- **WHEN** one contract has `daysUntilDeadline` 0 and another has 1
- **THEN** the first shows "Vence hoje" and the second "Faltam 1 dia"

#### Scenario: Contracts that ask for no action are left out

- **WHEN** the server returns contracts `EXPIRED` and `ON_TRACK` besides one `NOTIFY_BY`
- **THEN** only the `NOTIFY_BY` contract is shown and the summary reads "1 contrato pede ação"

#### Scenario: Request goes to the portal backend with the credential

- **WHEN** the contracts are requested
- **THEN** a single `GET` is sent to the configured portal API base URL at `/api/v1/contracts` with `Authorization: Bearer <credential>`

### Requirement: Contract alerts states

While the first answer is pending, Avisos SHALL show only a loading state announced as "Carregando avisos…". When no contract asks for action, it SHALL show "Nenhum contrato pede aviso agora.". When the contracts cannot be obtained and nothing is on screen, it SHALL show the failure reason and a "Tentar novamente" action that requests them again. A response outside the expected shape MUST be treated as a failure, never shown partially.

#### Scenario: Loading

- **WHEN** Avisos is shown and the first answer has not arrived
- **THEN** only the loading state announced as "Carregando avisos…" is shown

#### Scenario: No contract asks for action

- **WHEN** the server returns no `NOTICE_OVERDUE` or `NOTIFY_BY` contract
- **THEN** "Nenhum contrato pede aviso agora." is shown and no summary is shown

#### Scenario: Server error without a list on screen

- **WHEN** the first request is answered `500`
- **THEN** "O servidor não conseguiu responder corretamente. Tente novamente em instantes." and "Tentar novamente" are shown

#### Scenario: Response outside the contract

- **WHEN** the server returns a contract without `daysUntilDeadline`
- **THEN** the failure reason and "Tentar novamente" are shown and no contract is shown

#### Scenario: Retry after an error

- **WHEN** the error is shown and the manager chooses "Tentar novamente" and the server answers
- **THEN** the contracts of the answer are shown

### Requirement: Refreshing the contract alerts

Pulling Avisos down, or pressing "Atualizar avisos" in the header, SHALL request the contracts again and replace them with the new answer. While a request runs, "Atualizar avisos" SHALL be disabled and report itself busy, so that a second press sends no request; on the error screen it SHALL retry like "Tentar novamente". Each time the Avisos tab returns to view, the contracts SHALL be requested again in the background, keeping those on screen until the answer arrives. When a refresh fails with a server or contract error while contracts are on screen, they SHALL stay and a notice SHALL state the failure reason followed by "Mostrando dados de dd/MM/yyyy às HH:mm", the fetch time of the contracts on screen.

#### Scenario: Refresh button

- **WHEN** the contracts are shown and the manager presses "Atualizar avisos"
- **THEN** a new request is sent to `/api/v1/contracts` and the contracts of the new answer replace the previous ones

#### Scenario: Refresh button while a request runs

- **WHEN** a refresh is still running
- **THEN** "Atualizar avisos" is disabled and busy, and a second press sends no request

#### Scenario: Returning to the tab refreshes in the background

- **WHEN** Avisos was shown, the manager chooses "Início" and then "Avisos" again
- **THEN** the contracts are requested again while those already shown stay on screen, without the loading state

#### Scenario: Refresh fails with a server error

- **WHEN** the contracts are shown and a refresh is answered `500`
- **THEN** the previous contracts stay and the notice "O servidor não conseguiu responder corretamente. Tente novamente em instantes. Mostrando dados de 09/12/2026 às 09:00" is shown, with the fetch time of those contracts

### Requirement: Contract alerts without connectivity

When the contracts cannot reach the server or get no answer in time, the last contracts fetched on the device SHALL be shown with the notice "Não foi possível atualizar agora. Mostrando dados de <date and time>" (the PRD text), where `<date and time>` is the fetch time, always as `dd/MM/yyyy às HH:mm`, even when it was fetched on the current day. The notice SHALL be announced to assistive technologies. Without a stored copy, "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." and "Tentar novamente" SHALL be shown. A later successful request SHALL remove the notice.

#### Scenario: Offline with contracts fetched today

- **WHEN** the contracts were fetched today at 14:32 and Avisos is opened again without connectivity
- **THEN** the same contracts are shown with "Não foi possível atualizar agora. Mostrando dados de 09/12/2026 às 14:32"

#### Scenario: Offline without a stored copy

- **WHEN** the contracts have never been fetched on the device and the request cannot reach the server
- **THEN** "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." and "Tentar novamente" are shown

#### Scenario: Connectivity returns

- **WHEN** the offline notice is shown and a refresh succeeds
- **THEN** the notice disappears and the new contracts are shown

### Requirement: Session rejected while reading the contracts

When the contracts request is answered with `401`, the app SHALL end the local session with the expired-session outcome, show the sign-in form with "Sua sessão expirou. Entre novamente." and clear the Avisos badge.

#### Scenario: Expired session on Avisos

- **WHEN** the contracts request is answered `401`
- **THEN** the sign-in form shows "Sua sessão expirou. Entre novamente.", no credential, identity or cached contracts remain, and no badge is shown after signing in until the contracts are read again

### Requirement: Contract detail

Choosing a contract SHALL open a detail sheet titled "Contrato <number>", with the customer name and code below the title, the alert kind in text, and the rows "Data limite do aviso" (dd/MM/yyyy), "Fim da vigência" (dd/MM/yyyy), "Prazo de aviso" ("<n> dias"), "Renovação automática" ("Sim" or "Não") and "Tem aditivo" ("Sim" or "Não"). Dates are calendar dates without time-zone conversion. The sheet SHALL close by dragging it down, by "Fechar", by a tap outside it, by the system back action and by Esc on web, leaving Avisos as it was. On Android and iOS, opening the sheet SHALL move the screen-reader focus to its title.

#### Scenario: Opening a contract

- **WHEN** the manager chooses "Contrato CT-2026-003" of "Luz & Cia" (code "C-0042"), deadline 2026-12-06, end of term 2027-01-05, notice of 30 days, auto-renewal on and no amendment
- **THEN** a sheet shows "Contrato CT-2026-003", "Luz & Cia · C-0042", "Prazo de aviso vencido", "Data limite do aviso" "06/12/2026", "Fim da vigência" "05/01/2027", "Prazo de aviso" "30 dias", "Renovação automática" "Sim" and "Tem aditivo" "Não"

#### Scenario: Closing the sheet

- **WHEN** the contract sheet is open and the manager chooses "Fechar"
- **THEN** the sheet closes and Avisos shows the same contracts at the same position

#### Scenario: Back closes the sheet

- **WHEN** the contract sheet is open and the manager uses the system back action
- **THEN** the sheet closes and the Avisos tab stays selected

### Requirement: Orders in finance are unavailable

Below the contracts, Avisos SHALL show the block "Pedidos no financeiro" stating "Ainda indisponível: o portal não informa há quanto tempo cada pedido está no financeiro.". The block MUST NOT show any figure about orders.

#### Scenario: Block with contracts on screen

- **WHEN** Avisos shows the contracts
- **THEN** "Pedidos no financeiro" and "Ainda indisponível: o portal não informa há quanto tempo cada pedido está no financeiro." are shown below them

#### Scenario: Block with no contract asking for action

- **WHEN** Avisos shows "Nenhum contrato pede aviso agora."
- **THEN** the "Pedidos no financeiro" block is shown as well

### Requirement: Avisos badge

After the manager signs in or a session is restored, the contracts SHALL be read without the manager visiting Avisos, and the "Avisos" tab SHALL show a badge with the number of contracts that ask for action. The count SHALL be part of the tab's accessible name, as "Avisos (<n>)". The badge SHALL follow every later read, including an offline copy; with no contract asking for action, or before the first read, no badge SHALL be shown. Signing out or a rejected session MUST clear the badge.

#### Scenario: Badge after signing in

- **WHEN** Fernanda Cavalcanti signs in and the server returns three contracts that ask for action
- **THEN** Início is shown and the "Avisos" tab shows "3", with the accessible name "Avisos (3)", before Avisos is opened

#### Scenario: Badge follows a refresh

- **WHEN** the badge shows "3" and a refresh of Avisos returns one contract that asks for action
- **THEN** the badge shows "1"

#### Scenario: No contract asks for action

- **WHEN** the server returns no contract that asks for action
- **THEN** the "Avisos" tab shows no badge and its accessible name is "Avisos"

#### Scenario: Badge after signing out and in again

- **WHEN** the badge shows "3", the manager signs out and signs in again, and the server returns one contract that asks for action
- **THEN** the badge never shows "3" after signing out and shows "1" once the contracts are read
