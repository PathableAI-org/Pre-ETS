---
id: PREETS-SESSION-001
classifications:
  - Functional
dependencies:
  - PREETS-INFRA-001
---

# Authentication required by default

## Description

A protected frontend application page, route handler or Server Action, including `/`, may be accessed only by an authenticated user. A frontend application page, route handler or Server Action must be considered protected if it is not explicitly designated public. A
new application resource must be considered a protected resource if it is not explicitly designated public.
Backend/API expiration-response policy remains outside this contract.

## Rationale

A default protection boundary prevents accidental public exposure. The sign-in callback must be reachable before a
session exists, and sign-in failures must be explainable without authenticated access.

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

## Acceptance criteria

1. A request without valid authentication obtains no protected content from any protected frontend page,
   route handler, or Server Action, including `/`. Protection applies at each of these entry points, not only
   to navigation through another page.
2. Explicitly designated public resources include the OIDC callback, sign-in error page, health checks, logout and the signed-out page, and the dedicated expired/missing-session recovery
   content required by PREETS-SESSION-007. A logout whose session has already ended, or that carries none, ends
   nothing and shows the signed-out page.
   These resources and recovery content are available without authentication; this does not require a
   separate recovery page or a particular rendering mechanism. The callback must still validate
   authentication before establishing an authenticated session under PREETS-SESSION-003.
   Static assets needed to display unauthenticated pages may load without a session only if they contain
   no protected information. Every route under the test seam path prefix that PREETS-INFRA-001 blocks at every
   production ingress is available without authentication, and a request to such a route does not create an
   application session. These exceptions do not bypass tenant resolution, the non-secret configuration requirement, or production
   ingress blocking under PREETS-TENANT-003, PREETS-SECURITY-001, and PREETS-INFRA-001.
3. Adding an application resource leaves it protected unless it is explicitly designated public.

## Open questions

None for the current public-resource policy and frontend scope. Engineering must choose an enforcement
mechanism that protects every in-scope entry point by default; this contract does not prescribe that mechanism.

## Verification Plan

HTTP/application checks of frontend pages, route handlers, and Server Actions, including direct requests
and `/`, plus route-policy inspection, establish default enforcement and public exceptions; browser Gherkin
establishes the protected navigation outcome. A finite route sample alone cannot establish the default for new routes. Application-boundary HTTP evidence
must demonstrate that routes under the test seam path prefix do not require authentication and that a request to one
without a session does not create one. HTTP/application evidence must also establish unauthenticated callback reachability
and sign-in error presentation, while failed or rejected callbacks do not establish authenticated access.
Application/resource-content assessment must demonstrate that publicly accessible assets needed for these
pages contain no protected information, including the public build output designated on 2026-11-16. No specific authentication-failure response for deferred backend
resources is established here.
Diagnostic configuration safety and production ingress protection require their
own evidence; unauthenticated application access does not establish either.

Evidence assumptions follow the shared session context. Unresolved verification conditions follow the Open questions above.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
