---
id: PREETS-SESSION-005
classifications:
  - Functional
---

# Independent request tenant and session binding

## Description

A protected request using an authenticated session may be granted access only if its session tenant equals the tenant
that independent request tenant resolution, as [PREETS-TENANT-003](../tenant/PREETS-TENANT-003.md) sets, returns
for it. A protected request whose session tenant differs from that
tenant must receive a 403 Forbidden page. This contract applies to the result of tenant resolution regardless of how
that result is obtained. A request whose tenant resolution outcome is tenant not
found receives [PREETS-TENANT-005](../tenant/PREETS-TENANT-005.md)'s outcome, not this 403.

## Rationale

A Tenant A session must not grant access to Tenant B or reinterpret Tenant B as Tenant A.

## Acceptance criteria

1. Matching request and session tenants permit tenant-binding validation to succeed, subject to other access checks.
2. Different request and session tenants forbid access and expose a 403 Forbidden page.
3. A valid session does not bypass request tenant resolution or substitute the session tenant for the tenant returned by that resolution.
4. Tenant/session comparison depends on the resolved tenant identity, without imposing a tenant resolution mode or mechanism.

## Open questions

Whether the 403 page is rendered directly or reached through navigation remains a delivery decision; forbidden access must retain HTTP 403 semantics.

## Verification Plan

HTTP/application and browser/BDD evidence must establish independent request-tenant resolution, matching-tenant access subject to other checks, and actual HTTP 403 plus the forbidden experience for mismatches. Cookie host isolation alone does not establish independent tenant/session comparison. The 403 navigation/rendering choice remains unresolved without changing required HTTP semantics.

Where this requirement's evidence involves sign-in, application evidence must establish real OIDC redirects, callbacks,
session creation, tenant binding, and recovery. Controlled authentication seams may support other outcomes only with
independently established authentication behavior and documented assumptions. Fabricated store records do not establish
login. Browser observations are needed for user experience; finite application observations do not establish every
environment. Redis, browser messaging APIs, framework files, component reuse, and local Keycloak are context rather than
required technologies, and implementation mechanisms and CI scheduling are outside this requirement.
