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
path prefix and lists the open test seams and where each is. A test seam that is missing from that list must still
be blocked.

## Rationale

A test seam exists only so a test can observe or set up something, and one can expose what no user should reach, such
as a tenant's configuration. Infrastructure owns keeping test seams out of production. Application availability does
not establish that external production access is blocked.

## Acceptance criteria

1. Every request to a test seam or to any path under the test seam path prefix, by any HTTP method and on any host
   including a valid configured tenant host, is blocked through every production ingress before reaching the
   application.
2. Blocking responses do not expose tenant configuration, and a route's availability in the application does not bypass
   ingress protection.

## Design constraints

- A person explicitly approved this constraint: production ingress rules block the whole test seam path prefix, so a
  test seam added under it is blocked without an ingress change; application-level environment gating is not the
  control.

## Open questions

None.
