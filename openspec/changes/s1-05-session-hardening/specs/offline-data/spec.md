## ADDED Requirements

### Requirement: Queries in flight when the session ends

A cached query that started before the cached data was removed MUST NOT store its response afterwards. It SHALL still return the received data to its caller.

#### Scenario: Answer arrives after sign-out

- **WHEN** a cached query is pending, the cached data is removed, and the query then succeeds
- **THEN** it returns the data and no copy is stored

#### Scenario: Later queries are cached again

- **WHEN** a query starts after the cached data was removed and succeeds
- **THEN** its copy is stored
