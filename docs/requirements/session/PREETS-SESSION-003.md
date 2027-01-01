---
id: PREETS-SESSION-003
classifications:
  - Functional
---

# Authenticated session identity

## Description

A successful sign-in must establish an application session bound to the authenticated user and to the tenant under
which authentication occurred.

Connection-loss behavior is outside this contract.

## Rationale

Subsequent access depends on a trustworthy identity and tenant binding.

## Acceptance criteria

1. Successful OIDC completion establishes a session bound to the authenticated user and authentication tenant.
2. Failed or rejected authentication does not establish an authenticated application session.
3. A subsequent protected request uses the established identity and tenant association.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.
