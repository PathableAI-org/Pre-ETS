# Pre-ETS

Pre-ETS: a multi-tenant application in which job coaches document the services they deliver to participants. This
glossary defines what the project's domain terms mean; requirements own behavior and the strategy documents own design.

## Tenants

**Tenant alias**:
The short lowercase name, made of letters and hyphens, that identifies one tenant. In host mode it is the label a
request's host carries in front of the base hostname; in static mode it is the one alias the deployment is set to.
_Avoid_: Tenant id, tenant slug, subdomain

**Tenant resolution**:
The selection of exactly one tenant alias for one request, from the request's host or from the static alias as the
resolution mode says, before any tenant-dependent behavior runs. Each request carries its own selected alias; there is
no process-wide current tenant. Requirement area `TENANT`.
_Avoid_: Tenant lookup, current tenant, tenant switching

**Resolution mode**:
The deployment-wide choice of how tenant resolution selects a tenant: host mode, which takes the alias from the
request's host, or static mode, which always selects one configured alias whatever the host.
_Avoid_: Tenant mode, routing mode

**Request host**:
The host a request names. In host mode it either selects its tenant, when it carries the alias of a tenant with a
tenant file, or matches none; static mode ignores it.
_Avoid_: Tenant host, subdomain

**System configuration**:
The process-level settings a deployment starts with and keeps for its lifetime, such as the resolution mode; invalid
settings prevent startup. It is not the tenant configuration, which is one tenant's settings, read per request and
changeable by an operator while the process runs.
_Avoid_: Environment configuration, process configuration
