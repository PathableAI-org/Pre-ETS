---
id: PREETS-SESSION-002
classifications:
  - Functional
---

# Tenant-configured OIDC authentication

## Description

A sign-in must authenticate the user through the OIDC identity provider configured for the resolved tenant. The
application must not provide its own username/password sign-in experience.

Connection-loss behavior is outside this contract.

## Rationale

The tenant identity provider owns authentication mechanisms.

## Acceptance criteria

1. Tenant configuration contains enough non-secret OIDC integration settings and, when needed, server-only secret lookup keys to initiate and complete authentication under PREETS-SECURITY-001.
2. Authentication uses the resolved tenant’s integration rather than another tenant’s configuration.
   Integration follows the OIDC contract and tenant configuration without coupling application policy
   to a particular identity-provider vendor.
3. Users are directed to the identity provider for authentication; the application does not collect local username/password credentials.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.
