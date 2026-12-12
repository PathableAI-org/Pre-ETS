---
id: PREETS-INFRA-001
classifications:
  - Functional
  - Security
---

# Block test seams at production ingress

## Owner / responsible boundary

Production infrastructure ingress

## Description

Every production ingress must block all traffic to every test seam, and to every path under the test seam path
prefix, before it reaches the frontend application, regardless of route, HTTP method, or tenant host. The ingress
response must not expose tenant configuration. The
[Test seams section of the repository's planning file](../../../.agents/planning.md#test-seams) names the test seam
path prefix and lists the open test seams, where they can be found; a test seam that is missing from that list is still
covered.

## Rationale

A test seam exists only so a test can observe or set up something, and one can expose what no user should reach, such
as a tenant's configuration. Infrastructure owns keeping test seams out of production. Application availability does
not establish that external production access is blocked.

## Sources

- Decision: Maintainer direction on 2026-12-08 retires PREETS-TENANT-006; this requirement still blocks every route
  under the test seam path prefix, and its acceptance criteria no longer name the diagnostic route.
- Decision: Maintainer approval on 2026-10-03 authorizes this replacement, preserving the approved behavior from
  2026-10-02 and 2026-10-03 except for the explicitly revised request scope and static selector clarification.
- Decision: Maintainer direction on 2026-12-11 moves the deployment gate that this requirement's Verification Plan
  held, a policy check before infrastructure is applied and deployment success only when the post-deployment ingress
  check passes, to an operations expectation, because only the team shipping a change notices it.
- Engineering guidance: the test-seams reference of the `pathable-engineering` plugin's `plan-verification` skill,
  which this repository adopts, keeps test seams and their paths out of requirements, keeps the list of open test
  seams in the planning file, and keeps containment in production while any test seam exists. This requirement
  therefore names neither a test seam nor its path, and still covers every route under the test seam path prefix.
- Decision: Maintainer decision on 2026-12-12, in review of [#700](https://github.com/PathableAI-org/Pre-ETS/pull/700),
  classifies this requirement Security as well, and keeps the test seam path prefix and the list of open test seams
  in the planning file.

## Acceptance criteria

1. Every request to a test seam or to any path under the test seam path prefix, by any HTTP method and on any host
   including a valid configured tenant host, is blocked through every production ingress before reaching the
   application.
2. Blocking responses do not expose tenant configuration, and a route's availability in the application does not bypass
   ingress protection.

## Design constraints

- Production ingress rules block the whole test seam path prefix, so a test seam added under it is blocked without an
  ingress change; application-level environment gating is not the control.

## Open questions

None.

## Related requirements

- Replaces the ingress obligation in [PREETS-TENANT-002](../deprecated/tenant/PREETS-TENANT-002.md).

## Verification Plan

Pre-deployment policy-as-code assessment of the planned production infrastructure must establish blocking coverage and
precedence for every production frontend ingress, all methods, and the test seam path prefix. Policy validation must
demonstrate rejection of missing or bypassable controls. Post-deployment HTTP evidence against every deployed
production ingress must establish actual blocking of each listed test seam and of paths under the test seam path
prefix that no route serves, absence of tenant configuration disclosure, and rejection before forwarding. A permitted application request provides evidence that general
unreachability is not mistaken for blocking.

Policy assessment and deployed results establish different claims: a policy check of planned infrastructure does not
establish that the deployed environment matches it. A 404 alone does not locate rejection at ingress; finite probes
alone do not establish every route and method combination, and probes of the listed test seams do not reach a test
seam missing from the list. The deployment environment and its entry points remain
verification context to supply.
