---
id: PREETS-SESSION-008
classifications:
  - Functional
---

# Server-authoritative tenant idle timeout

## Description

The idle timeout of an authenticated user's session must be the idle timeout its tenant configuration set when the
session was established or last renewed, or the default idle timeout if that configuration omitted it. A tenant's
configured idle timeout must be a whole number of minutes from the minimum idle timeout through the maximum idle
timeout inclusive. The expiration of a session must be enforced by the server independently of browser timers. An absolute maximum session
lifetime is outside this contract.

- The minimum idle timeout must be 5 minutes.
- The maximum idle timeout must be 30 minutes.
- The default idle timeout must be 30 minutes.

Connection-loss behavior is outside this contract.

## Rationale

A browser cannot grant access after the authoritative deadline.

A session adopts a changed idle timeout when it is next renewed, not when the tenant configuration changes. Tenant
configuration changes rarely, so the temporary difference between sessions is accepted.

## Acceptance criteria

1. A tenant's idle timeout is a whole number of minutes from the minimum idle timeout through the maximum idle
   timeout inclusive, and an omitted setting yields the default idle timeout. An explicit idle timeout outside that
   domain makes the selected tenant file malformed under PREETS-TENANT-004, so requests for that tenant receive its
   malformed-file outcome (PREETS-TENANT-004 AC6, subject to PREETS-TENANT-004 AC9's cached-configuration rule), and the default idle timeout is not
   substituted.
2. A new authenticated session has a deadline derived from the configured idle timeout.
3. Before the session's current deadline, the server's receipt of an authenticated request representing qualifying
   activity renews the session, adopting the tenant’s idle timeout and warning lead in effect at that time. Idle
   timeout and warning lead changes take effect for that session on this renewal; existing sessions need not change
   simultaneously.
4. At or after the deadline, no request revives the session or obtains protected access, even if browser timers are
   disabled.
5. Traffic not caused by qualifying user activity does not renew the session or move its deadline (see PREETS-SESSION-009).

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

## Verification Plan

External configuration assessment and application HTTP evidence must establish the whole-minute domain from the minimum through the maximum idle timeout, the default idle timeout for an omitted setting, the PREETS-TENANT-004 malformed-file outcome for actual requests of a
tenant whose configuration sets an invalid explicit idle timeout, without default substitution (evidence that changes
the file between requests waits out or empties the cached configuration, as PREETS-TENANT-004's plan says), initial and renewed deadlines, no revival at or after expiration, and enforcement independent of browser timers. Evidence must include cross-instance and concurrent renewal/expiration conditions and distinguish qualifying activity from background traffic. Internal transformation evidence alone does not establish stored enforcement or protected access. Evidence must include changes to the tenant's idle timeout and warning lead between renewals: an
unrenewed session retains its established deadline, while a qualifying renewal before that deadline applies
the then-effective policy. Exercise independently active sessions adopting the change at different renewals
and establish that a later configuration increase cannot revive a session already expired under its
authoritative deadline. Temporary policy differences during this gradual propagation are accepted, not a
claim of simultaneous configuration rollout.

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
