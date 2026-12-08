## ADDED Requirements

### Requirement: Session rejected by a data query

While a manager is signed in, a portal data query answered with `401` SHALL end the local session with the same outcome as an expired session on reopening: the stored credential, the stored identity and every cached copy are removed, and the sign-in form shows "Sua sessão expirou. Entre novamente.". The server is not asked to end the session, since it already rejected it.

#### Scenario: Data query rejected

- **WHEN** a signed-in manager's data query is answered `401`
- **THEN** no credential, identity or cached copy remains and the sign-in form shows "Sua sessão expirou. Entre novamente."

#### Scenario: Rejection without a signed-in manager is ignored

- **WHEN** a data query is answered `401` while the sign-in form is shown
- **THEN** the sign-in form stays without the expired-session message
