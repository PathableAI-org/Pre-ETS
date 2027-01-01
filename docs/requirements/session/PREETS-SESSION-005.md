---
id: PREETS-SESSION-005
classifications:
  - Functional
---

# Independent request tenant and session binding

## Description

A protected request using an authenticated session may be granted access only if its session tenant equals the tenant
that independent request tenant resolution returns for it. A protected request whose session tenant differs from that
tenant must receive a 403 Forbidden page. This contract applies to the result of tenant resolution regardless of how
that result is obtained. A request whose tenant resolution outcome is tenant not
found receives [PREETS-TENANT-005](../tenant/PREETS-TENANT-005.md)'s outcome, not this 403.

Connection-loss behavior is outside this contract.

## Rationale

A Tenant A session must not grant access to Tenant B or reinterpret Tenant B as Tenant A.

## Acceptance criteria

1. Matching request and session tenants permit tenant-binding validation to succeed, subject to other access checks.
2. Different request and session tenants forbid access and expose a 403 Forbidden page.
3. A valid session does not bypass request tenant resolution or substitute the session tenant for the tenant returned by that resolution.
4. Tenant/session comparison depends on the resolved tenant identity, without imposing a tenant resolution mode or mechanism.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

Whether the 403 page is rendered directly or reached through navigation remains a delivery decision; forbidden access must retain HTTP 403 semantics.
