---
id: PREETS-TENANT-003
classifications:
  - Functional
dependencies:
  - PREETS-TENANT-004
  - PREETS-TENANT-005
---

# Select the tenant for tenant-dependent frontend requests

**Owner / responsible boundary:** Frontend request tenant context

## Description

Every tenant-dependent frontend request must select exactly one configured tenant before tenant-dependent behavior
executes. This includes all authenticated requests and authentication flows that consume tenant configuration.
Assets and health checks require tenant resolution only when their behavior depends on tenant context. A framework
request is tenant-independent only once PREETS-SESSION-001 designates it public; until then it is a protected
resource, and the session check that protects it needs the request's tenant.

In host mode, selection follows the request Host, and two hosts that DNS treats as the same name select the same
tenant: letter case, one final dot, and a port from 0 to 65535 never change the selected tenant. A tenant alias is a
DNS hostname label: 1 to 63 letters, digits, and hyphens, starting and ending with a letter or digit, written in
lowercase. In static mode, selection always uses the configured static alias regardless of Host. Successful selection
must not substitute another tenant.

## Rationale

Tenant-dependent consumers must receive the intended organization context. Host or static selection must not
accidentally select another tenant.

## Sources

- Legacy source label: Functional Requirement; obligation attribution is recorded in the maintainer decisions below.
- Decision: Maintainer approval on 2026-10-03 authorizes this replacement, preserving the approved behavior from
  2026-10-02 and 2026-10-03 except for the explicitly revised request scope and static selector clarification.
- Decision: Maintainer direction on 2026-12-08, during review of the session admission spec, makes a framework
  request tenant-independent only once PREETS-SESSION-001 designates it public. Until then it needs tenant
  resolution, so on a host that names no tenant it ends as tenant not found.
- Decision: Maintainer decisions on 2026-12-08 make a host whose port is not digits select no tenant, like an
  out-of-range port, and an empty port no port, as URL parsing treats it.
- Decision: Maintainer direction on 2026-12-08 removes `GET /_test/tenant-config` from the tenant-dependent requests
  this requirement names, with the retirement of PREETS-TENANT-006.
- Decision: Maintainer decisions on 2026-12-07, made while specifying tenant resolution and tracked in
  [#644](https://github.com/PathableAI-org/Pre-ETS/issues/644), make a tenant alias a DNS hostname label (digits allowed) and treat
  hosts DNS considers the same name as selecting the same tenant, so a valid hostname reaches its tenant and a host
  whose alias is not a valid label never does. They replace the earlier constraint that no hostname validation is
  required beyond the literal pattern.

## Acceptance criteria

1. When host-based resolution is enabled, requests for two configured tenant hosts select their respective tenants,
   including interleaved requests.
2. Every authenticated request and tenant-configuration-consuming authentication flow uses the selected tenant
   context before executing tenant-dependent behavior.
3. In static mode with usable configuration, requests with known, unknown, or unresolvable hosts select the same
   configured static alias; `BASE_HOSTNAME` is not required in this mode.
4. Successful tenant-dependent behavior uses the selected tenant's configuration and never exhibits another tenant's
   configuration. Tenant-independent assets, health checks, and framework requests designated public under PREETS-SESSION-001 do
   not require tenant resolution; any other framework request does.
5. In host mode, hosts that differ only in letter case, in one final dot, or by a port from 0 to 65535 select the same
   tenant. A host whose label in front of `BASE_HOSTNAME` is not a valid tenant alias, that has more than one label or
   none in front of `BASE_HOSTNAME`, or that carries a path, credentials, a port that is not digits, or an
   out-of-range port selects no tenant and follows PREETS-TENANT-005. An empty port, as in a host that ends in a colon,
   is no port.

## Design constraints

- `TENANT_RESOLUTION=host` selects host mode; `BASE_HOSTNAME` is required only in this mode.
- Host selection parses the `${alias}.${BASE_HOSTNAME}` pattern, where `alias` is a DNS hostname label compared
  without regard to letter case, ignoring one final dot and a port from 0 to 65535.
- `BASE_HOSTNAME` must be a valid hostname in host mode. A single label, such as `localhost`, is valid.
- `TENANT_RESOLUTION=static` selects static mode. `TENANT_STATIC_ALIAS` is required in static mode and names the
  selected tenant; the host does not change that alias. It must be a valid tenant alias as written and is never
  lowercased.
- A setting the selected mode doesn't use is ignored, whatever its value. A required setting that is missing or
  invalid is system configuration that fails to parse, which prevents the server from starting (PREETS-TENANT-004).

## Open questions

None.

## Related requirements

- Replaces [PREETS-TENANT-001](../deprecated/tenant/PREETS-TENANT-001.md).
- Depends on [PREETS-TENANT-004](PREETS-TENANT-004.md) and [PREETS-TENANT-005](PREETS-TENANT-005.md).

## Verification Plan

Application HTTP and browser/BDD evidence must establish tenant selection and configuration application across two distinguishable tenants, interleaved requests, host and static modes, and the specified request classes. Application HTTP evidence must also establish host equivalence (letter case, one final dot, and in-range ports select the same tenant) and that hosts whose alias is not a valid hostname label select no tenant. Configuration assessment must establish mode-specific prerequisites, including static selection without BASE_HOSTNAME, refusal to start with an invalid BASE_HOSTNAME in host mode or an invalid TENANT_STATIC_ALIAS in static mode, and that the unused setting is ignored. Tenant-independent requests must remain outside the resolution obligation. No unresolved verification question is identified beyond the contract's stated scope.

## Delivery references

- [Tenant delivery parent #115](https://github.com/PathableAI-org/Pre-ETS/issues/115): coordinates the selected criteria.
- [S1 — Load and expose the selected non-secret tenant configuration #116](https://github.com/PathableAI-org/Pre-ETS/issues/116): AC 1, 3.
- [S2 — Establish tenant context before remaining tenant-dependent frontend behavior #117](https://github.com/PathableAI-org/Pre-ETS/issues/117): AC 2, 4.

Published work is tracked in the [tenant delivery plan](../../delivery/tenant-resolution.md). These links do not
establish executed verification evidence.

## Observability

No additional operational observability obligation is established by the current sources. Migration preserves the existing externally observable behavior; future operational obligations require a separate requirements decision.
