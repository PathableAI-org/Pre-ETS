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
