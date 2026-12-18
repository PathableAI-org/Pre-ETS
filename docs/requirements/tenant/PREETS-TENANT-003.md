---
id: PREETS-TENANT-003
classifications:
  - Functional
dependencies:
  - PREETS-TENANT-004
  - PREETS-TENANT-005
---

# Select the tenant for tenant-dependent frontend requests

## Owner / responsible boundary

Frontend request tenant context

## Description

Every tenant-dependent frontend request must select exactly one configured tenant before tenant-dependent behavior
executes. This includes all authenticated requests and authentication flows that consume tenant configuration. An
asset or health check need not go through tenant resolution if its behavior is tenant-independent. A framework request
may be considered tenant-independent only if [PREETS-SESSION-001](../session/PREETS-SESSION-001.md) designates it public. A framework request that is not
designated public is a protected resource, and its admission needs the request's tenant.

Tenant selection in host mode must follow the request host. Two hosts that DNS treats as the same name must select the
same tenant in host mode. Two hosts that differ only in any of the following must select the same tenant in host mode:

- letter case;
- one final dot;
- an in-range port.

A port must be considered in range if it is from the lowest port number to the highest port number; any other port is
out of range. The lowest port number must be 0. The highest port number must be 65535. A tenant alias must be a
hostname label written in lowercase. Tenant selection in static mode must use the configured static alias regardless
of the request host. Successful selection must not substitute another tenant.

## Rationale

Tenant-dependent consumers must receive the intended organization context. Host or static selection must not
accidentally select another tenant.

## Sources

- [PREETS-TENANT-001](../deprecated/tenant/PREETS-TENANT-001.md), the retired requirement this one replaces.

## Acceptance criteria

1. When host-based resolution is enabled, requests for two configured tenant hosts select their respective tenants,
   including interleaved requests.
2. Every authenticated request and tenant-configuration-consuming authentication flow uses the selected tenant
   context before executing tenant-dependent behavior.
3. In static mode with usable configuration, requests with known, unknown, or unresolvable hosts select the same
   static alias.
4. Successful tenant-dependent behavior uses the selected tenant's configuration and never exhibits another tenant's
   configuration. Tenant-independent assets, health checks, and framework requests designated public under PREETS-SESSION-001 do
   not require tenant resolution; any other framework request does.
5. In host mode, hosts that differ only in letter case, in one final dot, or by an in-range port select the same
   tenant. A host whose label in front of the base hostname is not a valid tenant alias, that has more than one label
   or none in front of the base hostname, or that carries a path, credentials, a port that is not digits, or an
   out-of-range port selects no tenant and follows PREETS-TENANT-005. An empty port, as in a host that ends in a colon,
   is no port.

## Open questions

None.

## Verification Plan

Application HTTP and browser/BDD evidence must establish tenant selection and configuration application across two distinguishable tenants, interleaved requests, host and static modes, and the specified request classes. Application HTTP evidence must also establish host equivalence (letter case, one final dot, and in-range ports select the same tenant) and that hosts whose alias is not a valid hostname label select no tenant. Tenant-independent requests must remain outside the resolution obligation. No unresolved verification question is identified beyond the contract's stated scope.
