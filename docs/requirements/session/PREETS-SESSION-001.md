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

## Rationale

A default protection boundary prevents accidental public exposure. The sign-in callback must be reachable before a
session exists, and sign-in failures must be explainable without authenticated access. Health checks hold no
protected information. The content-hashed build output can be
public because protected information is only ever rendered on the server, never placed in client bundles. A session's end must take
effect wherever its requests can reach protected data: if the backend still served a session after the user logged
out or the session expired, anyone holding what that session carried could read or change a participant's records
without the right to them.

## Sources

- Source: Maintainer-supplied discovery summary (2026-10-05), “Authentication and protected resources.”
- Decision: Maintainer direction on 2026-10-12 exempts all routes under the test seam path prefix, the prefix
  PREETS-INFRA-001 blocks at every production ingress, from authentication and confirms that the tenant diagnostic
  route under it does not create an application session. The same
  direction exempts the OIDC callback and sign-in error page from authentication so sign-in can complete and failures can be explained before
  session establishment. The maintainer also confirms default protection for all other frontend pages, route
  handlers, and Server Actions, including `/`; static assets needed to display unauthenticated pages may be
  accessible without a session only when they contain no protected information.
- Decision: Maintainer direction on 2026-11-16 ([#444](https://github.com/PathableAI-org/Pre-ETS/issues/444),
  decision 5) designates the framework's content-hashed build output (`/_next/static/**`) as a public asset
  class. Protected information is only ever server-rendered and never placed in client bundles. Browser and
  metadata assets (`/favicon.ico`, icon, manifest, robots, and sitemap routes) and the image optimizer
  (`/_next/image`) stay protected until a public page needs one. That asset is then designated individually,
  with its own content assessment.
- Decision: Maintainer direction on 2026-12-08, during review of the session admission spec, designates health checks
  as public resources: they hold no protected information, and operators probe a deployment without a session. No
  other framework request is designated by this decision; each stays protected until designated individually under
  the 2026-11-16 decision.
- Decision: Maintainer direction on 2026-12-09, during review of the sign-in spec, designates logout and the
  signed-out page as public resources. A logout needs no valid session: it ends the valid session of its tenant it
  carries, if any, and shows the signed-out page, including when the session has already ended or none is carried.
  When the session store cannot answer, PREETS-SESSION-006 AC4 still applies.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#702](https://github.com/PathableAI-org/Pre-ETS/pull/702),
  keeps the exemption of every route under the test seam path prefix in this requirement rather than in engineering
  guidance, so that AC2 and AC3's default protection are stated together.
- Source: [Telemetry exclusions, session recovery and backend denial after session end become requirements (#742)](https://github.com/PathableAI-org/Pre-ETS/issues/742),
  "Session end at the backend".
- Decision: Maintainer decisions on 2026-12-13, made while grilling #742, require that from the moment a session
  ends by logout or expiry, and at all times after, a request made on that session's behalf reveals no protected data
  and changes none, through the frontend and for a request sent straight to the backend, with no grace period. The
  rule covers all protected data the backend reads or changes, not only on-site records, and affects only the ended
  session's requests. The deferral of the backend's expiration response stays.
- Decision: Maintainer answers on 2026-12-14, while drafting this amendment for
  [#722](https://github.com/PathableAI-org/Pre-ETS/issues/722), extend AC4 to every ended session the glossary names,
  including one a callback ended when it established a new session for the same browser; state the protected data as
  PHI; classify this requirement as Security as well; and approve AC4's Verification Plan, with its evidence durable.
- Decision: Maintainer answers on 2026-12-14 to the requirements review of this amendment for #722 define a request on
  behalf of a session in the glossary, so that it includes every credential the session obtained; judge the moment a
  session ended on the shared clock at receipt, leaving a request received before it outside AC4; leave a logout's
  effect on the user's other sessions to PREETS-SESSION-010 AC6; and word AC4's paths as PREETS-HIPAA-002 AC2 does.
  Their further answers that day limit the term to the session identifier and the credentials or tokens issued to the
  session, and deny PHI to a request that presents them even when it also presents a valid session's identifier.
  Their later answers that day extend the term to credentials or tokens issued to the sign-in transaction
  that established the session, and limit AC4's change clause to the changes the request asks for, leaving records
  Pre-ETS keeps about the request itself, such as an audit record, outside AC4.

## Acceptance criteria

1. A request without valid authentication obtains no protected content from any protected frontend page,
   route handler, or Server Action, including `/`. Protection applies at each of these entry points, not only
   to navigation through another page.
2. Explicitly designated public resources include the OIDC callback, sign-in error page, health checks, logout and the signed-out page, and the dedicated expired/missing-session recovery
   content required by PREETS-SESSION-007. A logout whose session has already ended, or that carries none, ends
   nothing and shows the signed-out page. While the session store cannot answer, a logout is answered as
   PREETS-SESSION-006 AC4 sets.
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

## Open questions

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
pages contain no protected information, including the public build output designated on 2026-11-16; an assessment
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

Evidence assumptions follow the shared session context. Unresolved verification conditions follow the Open questions above.

## Related requirements

- [PREETS-HIPAA-002](../security/PREETS-HIPAA-002.md) requires that only an authenticated, authorized person or program
  reads or changes ePHI; AC4 states when an ended session stops counting as one. A request on behalf of an ended
  session fails the authentication PREETS-HIPAA-002 AC1 requires, even when it also presents a valid session's
  identifier.
- [PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md) limits on-site records to their owner; AC4 also
  denies the owner once the owner's session has ended.
- [PREETS-SESSION-008](PREETS-SESSION-008.md) AC4, [PREETS-SESSION-010](PREETS-SESSION-010.md) AC5 and AC6, and
  [PREETS-SESSION-006](PREETS-SESSION-006.md) AC6 deny protected access once a session has expired, been logged out or
  ended; AC4 extends that denial to every path to PHI and to changes.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
