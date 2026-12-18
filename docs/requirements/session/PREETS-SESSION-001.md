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

## Verification Plan

HTTP/application checks of frontend pages, route handlers, and Server Actions, including direct requests
and `/`, plus route-policy inspection, establish default enforcement and public exceptions; browser Gherkin
establishes the protected navigation outcome. A finite route sample alone cannot establish the default for new routes. Application-boundary HTTP evidence
must demonstrate that routes under the test seam path prefix do not require authentication and that a request to one
without a session does not create one. HTTP/application evidence must also establish unauthenticated callback reachability
and sign-in error presentation, while failed or rejected callbacks do not establish authenticated access.
Application/resource-content assessment must demonstrate that publicly accessible assets needed for these
pages contain no protected information, including the public build output AC2 designates; an assessment
of one build cannot establish this for later builds. HTTP/application evidence must also show that browser and
metadata assets and the image optimizer that no public page needs are refused without a session. No specific authentication-failure response for deferred backend
resources is established here.
Diagnostic configuration safety and production ingress protection require their
own evidence; unauthenticated application access does not establish either.

Application-boundary HTTP evidence, with synthetic data only, must establish AC4 for a session ended in each way the
glossary's ended session names: by logout, by expiry at its deadline, and by a callback that established a new session
for the same browser. At and after the moment the session ended, it sends reads and mutations of PHI as requests on
behalf of the ended session, through frontend pages, route handlers and Server Actions, and straight to the backend with
the ended session's identifier and every credential or token issued to it or to the sign-in transaction that established it. The evidence also sends reads and mutations that present both
the ended session's values and a valid session's identifier. For every one of these requests, no response reveals PHI,
and an authorized observation afterwards shows the targeted data unchanged. A finite timing observation cannot establish the moment itself for every request,
and a request received before it is outside AC4. A sample of resources cannot establish all PHI Pre-ETS reads or
changes, so resource-policy inspection must also show that every resource that reads or changes PHI reveals no PHI to,
and makes none of the requested changes to PHI for, a request on behalf of an ended session. No specific response status
or body is established for the denied request. This evidence is durable; its consumer is every later change to how
the backend admits requests or how a session ends.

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
