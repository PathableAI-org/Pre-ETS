# Authentication and session management

This file holds the scope, shared limits, related requirements and verification context of the session
requirements, PREETS-SESSION-001 to PREETS-SESSION-013. Each requirement states its own whole contract; nothing here
adds an obligation, a condition or an exception to one.

## Scope

The scope covers protected application access, tenant OIDC authentication, transient sessions, idle timeout,
and browser protection. The status and form of the backend's response to a request on behalf of an ended session,
absolute maximum session lifetime, CI scheduling, and implementation mechanisms are outside these requirements. Redis,
browser messaging APIs, framework files, component reuse, and local Keycloak are context rather than required
technologies.

## Shared limits

- Behavior while the server is unreachable, including the warning, expiration at a local deadline or on resume,
  concealment of protected content, an offline browser-expiration policy and disabling input outside
  server-dependent data-input forms, is undecided and belongs to a future session requirement, not yet written.
  These contracts keep server-authoritative expiration without defining that connection-loss workflow.
  [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity and disabled inputs for
  data-input forms.
- Pixels the browser or operating system paints before page scripts run on resume, such as a wake snapshot, are
  outside application control.

## Related requirements

Request tenant resolution follows [PREETS-TENANT-003](../tenant/PREETS-TENANT-003.md), configuration
retrieval follows [PREETS-TENANT-004](../tenant/PREETS-TENANT-004.md), and invalid host-based tenants
retain [PREETS-TENANT-005](../tenant/PREETS-TENANT-005.md)’s HTTP 404 outcome. The session-binding HTTP 403 of
[PREETS-SESSION-005](../session/PREETS-SESSION-005.md) applies to a resolved request tenant differing from the
authenticated session tenant, not to an invalid tenant host.
OIDC configuration follows [PREETS-SECURITY-001](../security/PREETS-SECURITY-001.md): tenant files contain
non-secret integration settings and lookup keys only; credentials resolve separately on the server.
Routes under the test seam path prefix remain subject to [PREETS-INFRA-001](../infrastructure/PREETS-INFRA-001.md);
[PREETS-SESSION-001](../session/PREETS-SESSION-001.md) AC2 exempts them from authentication. The separate tenant,
configuration-safety, and production-ingress obligations remain intact.

## Verification context

Application evidence must establish real OIDC redirects, callbacks, session creation, tenant binding, and recovery.
Controlled authentication seams may support other outcomes only with independently established authentication
behavior and documented assumptions. Fabricated store records do not establish login. Browser observations are needed
for user experience; finite application observations do not establish every environment.

Compatibility evidence is provider-neutral, against the repository's Compose Keycloak service and its tracked realm,
which are the current development and test environment. Passing local Keycloak scenarios does not establish Microsoft
behavior or universal OIDC-provider compatibility. Microsoft scenarios are an accepted limitation: they stay
outstanding until a real client is available for discovery of the Microsoft product, tenant and any broker topology,
and Microsoft compatibility is unverified and unclaimed. A broker chain needs its own freshness evidence before
compatibility is claimed; requiring fresh upstream authentication through a broker is deployment configuration.
