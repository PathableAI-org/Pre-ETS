---
id: PREETS-SESSION-001
classifications:
  - Functional
  - Security
dependencies:
  - PREETS-INFRA-001
---

# Authentication required by default

## Description

A protected frontend application page, route handler or Server Action, including `/`, may be accessed only by an
authenticated user. A frontend application page, route handler or Server Action must be considered protected if it is
not explicitly designated public. A new application resource must be considered a protected resource if it is not
explicitly designated public. From the moment a session ends, a request on behalf of that session reveals no PHI and
makes none of the changes to PHI it asks for, whether it reaches the backend through the frontend or is sent straight to the backend. The status and
form of the backend's response to such a request remain outside this contract.

Connection-loss behavior is outside this contract.

## Rationale

A default protection boundary prevents accidental public exposure. The sign-in callback must be reachable before a
session exists, and sign-in failures must be explainable without authenticated access. Health checks hold no
protected information. The content-hashed build output can be
public because protected information is only ever rendered on the server, never placed in client bundles. A session's end must take
effect wherever its requests can reach protected data: if the backend still served a session after the user logged
out or the session expired, anyone holding what that session carried could read or change a participant's records
without the right to them.

AC4 states when an ended session stops counting as the authenticated, authorized person or program that
[PREETS-HIPAA-002](../security/PREETS-HIPAA-002.md) requires before anyone reads or changes ePHI. AC4 also denies the owner of an on-site record, which
[PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md) limits to its owner, once the owner's session has
ended. [PREETS-SESSION-008](PREETS-SESSION-008.md) AC4, [PREETS-SESSION-010](PREETS-SESSION-010.md) AC5, and
[PREETS-SESSION-006](PREETS-SESSION-006.md) AC6 deny protected access once a session has expired, been logged out or
ended; AC4 extends that denial to every path to PHI and to changes.

## Acceptance criteria

1. A request without valid authentication obtains no protected content from any protected frontend page,
   route handler, or Server Action, including `/`. Protection applies at each of these entry points, not only
   to navigation through another page.
2. Explicitly designated public resources include the OIDC callback, sign-in error page, health checks, logout and the signed-out page, and the dedicated expired/missing-session recovery
   content required by PREETS-SESSION-007. A logout needs no valid session. PREETS-SESSION-014 sets what a logout
   ends and what it tells the person, and PREETS-SESSION-006 AC4 sets how a logout is answered while the session
   store cannot answer.
   These resources and recovery content are available without authentication; this does not require a
   separate recovery page or a particular rendering mechanism. The callback must still validate
   authentication before establishing an authenticated session under PREETS-SESSION-003.
   Static assets needed to display unauthenticated pages may load without a session only if they contain
   no protected information. The framework's content-hashed build output is a public asset class, and protected
   information is never placed in it. Browser and metadata assets (the favicon, icons, the manifest, and the robots and
   sitemap routes) and the image optimizer each stay protected until a public page needs it; it is
   then designated public individually, with its own assessment of its content. Every route under the test seam path prefix that PREETS-INFRA-001 blocks at every
   production ingress is available without authentication, and a request to such a route does not create an
   application session. These exceptions do not bypass tenant resolution, the non-secret configuration requirement, or production
   ingress blocking under PREETS-TENANT-003, PREETS-SECURITY-001, and PREETS-INFRA-001.
3. Adding an application resource leaves it protected unless it is explicitly designated public.
4. A request on behalf of an ended session reveals no PHI and makes none of the changes to PHI it asks for. This holds for all of the following:
   - a request through the user interface, and a request that bypasses it;
   - every request Pre-ETS receives at or after the moment the session ended on the shared clock, with no grace
     period; a request received before that moment is outside this criterion;
   - all PHI Pre-ETS reads or changes, not only on-site records.

   A request that also presents a valid session's identifier is still a request on behalf of the ended session.
   Records Pre-ETS keeps about the request itself, such as an audit record, are outside this criterion.
   This criterion applies only to the ended session's requests; what a logout does to the user's other sessions is as
   PREETS-SESSION-010 AC6 decides.

## Design constraints

The maintainer approved stating the exemption of every route under the test seam path prefix in AC2, so that AC2 and
AC3's default protection are stated together.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

None for the current public-resource policy, frontend scope and denial after a session ends. Engineering must choose an enforcement
mechanism that protects every in-scope entry point by default; this contract does not prescribe that mechanism.
