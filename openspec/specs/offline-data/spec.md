# offline-data Specification

## Purpose

Keeps the last successful copy of read-only portal data on the device, so the manager still sees it, with the time it was fetched, when there is no connectivity.

## Requirements

### Requirement: Fresh data with connectivity

A cached query SHALL request the data from the portal backend. When the request succeeds, it SHALL store the response together with the time it was received, replacing any earlier copy for the same query, and SHALL return the data marked as fresh with that time. A failure to store the copy MUST NOT prevent the fresh data from being returned.

#### Scenario: Successful query

- **WHEN** a cached query succeeds at 2026-11-22 14:32
- **THEN** it returns the received data, marked as fresh, with the time 2026-11-22 14:32, and that copy is stored for the query

#### Scenario: Newer response replaces the copy

- **WHEN** a query that already has a stored copy succeeds again
- **THEN** the stored copy and its time are replaced by the new response

#### Scenario: Storage failure

- **WHEN** a cached query succeeds and storing the copy fails
- **THEN** the received data is still returned as fresh

### Requirement: Last copy without connectivity

When the request cannot reach the server or gets no answer in time, a cached query SHALL return the stored copy for that query, marked as not fresh, with the time it was originally fetched. Without a stored copy, it MUST fail with the original connectivity error. A stored copy that cannot be read is treated as absent.

#### Scenario: Fallback after a successful query

- **WHEN** a query succeeded at 2026-11-22 14:32 and later runs without connectivity
- **THEN** it returns the data stored at 14:32, marked as not fresh, with the time 2026-11-22 14:32

#### Scenario: Timeout

- **WHEN** a query with a stored copy gets no answer in time
- **THEN** it returns the stored copy marked as not fresh

#### Scenario: No copy and no connectivity

- **WHEN** a query that never succeeded runs without connectivity
- **THEN** it fails with the connectivity error and returns no data

#### Scenario: Copies are kept per query

- **WHEN** only query A has a stored copy and query B runs without connectivity
- **THEN** query B fails with the connectivity error and does not return the copy of query A

#### Scenario: Unreadable copy

- **WHEN** the stored copy for a query cannot be read and the query runs without connectivity
- **THEN** it fails with the connectivity error

### Requirement: Server answers are never masked

When the server answers with an error status, a cached query MUST fail with that error and MUST NOT return the stored copy. The stored copy SHALL remain unchanged.

#### Scenario: Session rejected

- **WHEN** a query with a stored copy is answered with `401`
- **THEN** it fails with the `401` error, does not return the copy, and the copy stays stored

#### Scenario: Server error

- **WHEN** a query with a stored copy is answered with `500`
- **THEN** it fails with the `500` error and does not return the copy

### Requirement: Cached data ends with the session

All stored copies SHALL be removed whenever the local session ends: when the user signs out (even without connectivity), when the server rejects a stored session, and when a user is refused for not being a manager. Removing copies MUST NOT remove anything stored by other parts of the app.

#### Scenario: Sign-out

- **WHEN** a signed-in manager with stored copies chooses "Sair"
- **THEN** no stored copy remains, and a query run afterwards without connectivity fails with the connectivity error

#### Scenario: Expired session

- **WHEN** the app reopens with stored copies and the server answers the session check with `401`
- **THEN** no stored copy remains

#### Scenario: Other data is kept

- **WHEN** copies are removed
- **THEN** values stored outside the cached queries are left untouched

### Requirement: Queries in flight when the session ends

A cached query that started before the cached data was removed MUST NOT store its response afterwards. It SHALL still return the received data to its caller.

#### Scenario: Answer arrives after sign-out

- **WHEN** a cached query is pending, the cached data is removed, and the query then succeeds
- **THEN** it returns the data and no copy is stored

#### Scenario: Later queries are cached again

- **WHEN** a query starts after the cached data was removed and succeeds
- **THEN** its copy is stored
