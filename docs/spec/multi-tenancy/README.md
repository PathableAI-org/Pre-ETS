# Multi-tenancy

Pre-ETS serves several tenants from one deployment. Every tenant-dependent request must act for exactly one tenant,
and never for another one by mistake. The models in this folder describe the protocols that keep tenants apart.

## Tenant resolution

Each request acts for the tenant that tenant resolution selects. There is no process-wide "current tenant" that one
request could leave behind for the next.

Tenant resolution resolves a request, not a host. It dispatches on the deployment's resolution mode, part of its
system configuration. In **static mode** the deployment names one tenant alias, and resolution always selects it,
whatever the request's host. It never substitutes another tenant. In **host mode** the request's host selects the
tenant: a host that names a tenant with a tenant file selects it, and any other host (an unknown alias, a missing tenant
file, a host outside the pattern, a malformed or missing host) matches none, so resolution answers not found. The system
configuration is data the protocols read. It is fixed when the process starts, and a deployment with invalid settings
never starts.

Host parsing, case, ports and the base hostname are not modelled: a request's host is already either a tenant's host or
unmatched. Tenant files changing between requests is not modelled either.

## What is here

- [`tenantResolution.qnt`](tenantResolution.qnt): tenant resolution of a request, which other components import. It
  only selects the resolution method for the configured mode. Its runnable model chooses the mode once and resolves
  one request per step.
- [`staticTenantResolution.qnt`](staticTenantResolution.qnt): the static tenant resolution protocol: the configured
  static alias is the tenant, whatever the request's host. Its runnable model resolves one request per step.
- [`hostTenantResolution.qnt`](hostTenantResolution.qnt): the host tenant resolution protocol: the tenant the request's
  host names, or none. Its runnable model resolves one request per step.
- [`tenant.qnt`](tenant.qnt): the tenant types the protocols share: the tenant alias, an opaque symbol that models
  compare only for equality, and the resolution result, a selected alias or not found.

The resolution mode itself is a type of [`systemConfiguration.qnt`](../systemConfiguration.qnt), since the system
configuration is not specific to tenancy, and the request is a type of [`request.qnt`](../request.qnt), since a request
is not specific to tenancy either.

## Further reading

- [Multi-tenancy strategy](../../multi-tenancy.md): the design, including host parsing, tenant files and failure
  outcomes.
- Requirements: [PREETS-TENANT-003](../../requirements/tenant/PREETS-TENANT-003.md) (selecting the tenant), [PREETS-TENANT-005](../../requirements/tenant/PREETS-TENANT-005.md) (unmatched hosts).
- [`GLOSSARY.md`](../../../GLOSSARY.md) for tenant alias, tenant resolution, resolution mode, request host and system configuration.
