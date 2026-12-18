---
id: PREETS-SESSION-003
classifications:
  - Functional
---

# Authenticated session identity

## Description

A successful sign-in must establish an application session bound to the authenticated user and to the tenant under
which authentication occurred.

## Rationale

Subsequent access depends on a trustworthy identity and tenant binding.

## Acceptance criteria

1. Successful OIDC completion establishes a session bound to the authenticated user and authentication tenant.
2. Failed or rejected authentication does not establish an authenticated application session.
3. A subsequent protected request uses the established identity and tenant association.

## Open questions

None.

## Verification Plan

Focused OIDC completion integration evidence observes actual session establishment and subsequent protected access, including failures. A fabricated session fixture alone cannot prove this claim.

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
