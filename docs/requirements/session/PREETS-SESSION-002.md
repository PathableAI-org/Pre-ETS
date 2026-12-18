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

## Verification Plan

OIDC contract/integration checks establish tenant-specific initiation, callback validation, and failed authentication outcomes. Browser Gherkin establishes delegation and the user journey; configuration-boundary checks establish required integration information.

Microsoft integration is a first-class scenario alongside the current local Compose Keycloak environment.
Apply the same behavioral expectations to each integration, including fresh-authentication evidence under
PREETS-SESSION-013.
Provider-specific configuration/fixtures do not change the common application contract.

Application evidence must establish real OIDC redirects, callbacks, session creation, tenant binding, and recovery.
Controlled authentication seams may support other outcomes only with independently established authentication behavior
and documented assumptions. Fabricated store records do not establish login. Browser observations are needed for user
experience; finite application observations do not establish every environment.

Compatibility evidence is provider-neutral, against the repository's Compose Keycloak service and its tracked realm,
which are the current development and test environment. Passing local Keycloak scenarios does not establish Microsoft
behavior or universal OIDC-provider compatibility. Microsoft compatibility is not claimed without a real Microsoft
execution; this limitation is accepted by maintainer decision until a real client is available for discovery of the
Microsoft product, tenant and any broker topology. A broker chain needs its own freshness evidence before compatibility
is claimed.

Unresolved verification conditions follow the Open questions above.
