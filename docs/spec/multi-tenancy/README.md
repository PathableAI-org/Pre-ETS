# Multi-tenancy

Pre-ETS serves several tenants from one deployment. Every tenant-dependent request must act for exactly one tenant,
and never for another one by mistake. The models in this folder describe the protocols that keep tenants apart.

## Tenant resolution

Each request acts for the tenant that tenant resolution selects. There is no process-wide "current tenant" that one
request could leave behind for the next.

Tenant resolution dispatches on the deployment's resolution mode, part of its system configuration. In this version
the only mode is **static mode**: the deployment names one tenant alias, and resolution always selects it. It never
substitutes another tenant. The system configuration is data the protocols read. It is fixed when the process starts,
and a deployment with invalid settings never starts.

Host mode, where the alias comes from each request's host, is not modelled in this version.

## What is here

- [`tenantResolution.qnt`](tenantResolution.qnt): tenant resolution, which other components import. It dispatches on
  the resolution mode, for now always to static resolution.
- [`staticTenantResolution.qnt`](staticTenantResolution.qnt): the static tenant resolution protocol: the configured
  static alias is the tenant.
- [`tenant.qnt`](tenant.qnt): the tenant types the protocols share, for now the tenant alias, an opaque symbol that
  models compare only for equality.

The resolution mode itself is a type of [`systemConfiguration.qnt`](../systemConfiguration.qnt), since the system
configuration is not specific to tenancy.

## Further reading

- [Multi-tenancy strategy](../../multi-tenancy.md): the design, including host parsing, tenant files and failure
  outcomes.
- Requirements: [PREETS-TENANT-003](../../requirements/tenant/PREETS-TENANT-003.md) (selecting the tenant).
- [`GLOSSARY.md`](../../../GLOSSARY.md) for tenant alias, tenant resolution, resolution mode and system configuration.
