---
title: Request pipeline
---

# Request pipeline: which evidence each stage needs and gives

This is the one pipeline every request to Pre-ETS passes through, shared by every spec here. An ordering rule is stated
as evidence: a stage that must come after another needs something only the earlier stage gives. A feature adds its rows
to these tables in the same pull request as its spec, and the whole table is checked again.

The pipeline's own claims, such as SPEC-PIPE-001, are in the [spec index](README.md#pipeline-claims). The claims about
the tenant rows are in [tenant-resolution/README.md](tenant-resolution/README.md), and those about client
authentication in [tenant-secrets/README.md](tenant-secrets/README.md).

These tables define their own words. A **stage** is one step of the pipeline; it needs one piece of **evidence** and
gives one. A **handler** answers a request and accepts one piece of evidence. Each evidence name, such as raw request,
selected alias, resolved tenant or started deployment, means what the stage that gives it has established.

| Stage                         | Needs                      | Gives                      |
| ----------------------------- | -------------------------- | -------------------------- |
| Validate system configuration | System configuration       | Valid system configuration |
| Start deployment              | Valid system configuration | Started deployment         |
| Receive request               | Started deployment         | Raw request                |
| Select tenant                 | Raw request                | Selected alias             |
| Take tenant configuration     | Selected alias             | Resolved tenant            |
| Resolve client authentication | Resolved tenant            | Client authentication      |

- **Validate system configuration** applies the rules SPEC-TENANT-020 and 027, and the deployment stops there when the system
  configuration is invalid.
- **Start deployment** starts serving only with valid system configuration, so a deployment with invalid settings
  never takes traffic and the deployment it would replace keeps serving.
- **Select tenant** selects the tenant alias (SPEC-TENANT-019, SPEC-TENANT-024, SPEC-TENANT-025, SPEC-TENANT-002), or ends the request as tenant not
  found.
- **Take tenant configuration** takes the selected alias's tenant configuration from the configuration cache, or
  reads its tenant file when no cached configuration remains, as
  [tenant-resolution/cache.md](tenant-resolution/cache.md) says. It gives a resolved tenant or ends the request as
  tenant not found or configuration failure, as the outcome table in
  [tenant-resolution/outcomes.md](tenant-resolution/outcomes.md) says.
- **Resolve client authentication** gives what the deployment presents to the tenant's identity provider: the secret the
  secrets provider resolves from the tenant's client secret lookup key, or nothing when the tenant's client
  authentication kind needs no secret, as [tenant-secrets/rules.md](tenant-secrets/rules.md) says. It comes after tenant
  resolution because the secret lookup key is part of the resolved tenant's configuration.

| Handler                                   | Accepts               |
| ----------------------------------------- | --------------------- |
| Authenticated pages                       | Resolved tenant       |
| Sign-in                                   | Client authentication |
| Assets, framework requests, health checks | Raw request           |

The first two rows' handlers are tenant-dependent; so is any data lookup, since the tenant decides which tenant's data it
reads. The second row's handlers are tenant-independent only while their behavior needs no tenant: an asset or
framework request that varies by tenant moves to the first row.

```alloy
abstract sig Evidence {}
one sig SystemConfiguration, ValidSystemConfiguration, StartedDeployment, RawRequest, SelectedAlias, ResolvedTenant, ClientAuthentication extends Evidence {}

abstract sig Stage { needs: one Evidence, gives: one Evidence }
one sig ValidateSystemConfiguration extends Stage {} { needs = SystemConfiguration and gives = ValidSystemConfiguration }
one sig StartDeployment extends Stage {} { needs = ValidSystemConfiguration and gives = StartedDeployment }
one sig ReceiveRequest extends Stage {} { needs = StartedDeployment and gives = RawRequest }
one sig SelectTenant extends Stage {} { needs = RawRequest and gives = SelectedAlias }
one sig TakeTenantConfiguration extends Stage {} { needs = SelectedAlias and gives = ResolvedTenant }
one sig ResolveClientAuthentication extends Stage {} { needs = ResolvedTenant and gives = ClientAuthentication }

abstract sig Handler { accepts: one Evidence }
abstract sig TenantDependent, TenantIndependent extends Handler {}
one sig AuthenticatedPages extends TenantDependent {} { accepts = ResolvedTenant }
one sig SignIn extends TenantDependent {} { accepts = ClientAuthentication }
one sig Assets, FrameworkRequests, HealthChecks extends TenantIndependent {} { accepts = RawRequest }

fun flow: Evidence -> Evidence { ~needs.gives }
```

## Claims

SPEC-TENANT-007 is two conditions on the table. The second line says every tenant-dependent handler accepts a
resolved tenant or something only it leads to. The first line makes a resolved tenant mean one tenant resolution gave:
no path from a raw request reaches it without selecting a tenant, so a stage that hands one out some other way fails
the check.

```alloy
-- SPEC-TENANT-007
assert tenantDependentNeedsResolvedTenant {
  ResolvedTenant not in RawRequest.^(flow - (Evidence -> SelectedAlias))
  all h: TenantDependent | h.accepts in ResolvedTenant.*flow
}
-- SPEC-TENANT-007
check tenantDependentNeedsResolvedTenant
```

SPEC-TENANT-010: a handler waits on tenant resolution when it accepts something resolution leads to.
`SelectedAlias.*flow` is the selected alias and everything after it.

```alloy
-- SPEC-TENANT-010
assert tenantIndependentSkipsResolution {
  all h: TenantIndependent | h.accepts not in SelectedAlias.*flow
}
-- SPEC-TENANT-010
check tenantIndependentSkipsResolution
```

SPEC-PIPE-001: `flow - (Evidence -> ValidSystemConfiguration)` removes every step into valid system configuration, so
what it still reaches from system configuration is reachable without validating it, and no handler may accept that.

```alloy
-- SPEC-PIPE-001
assert servedOnlyAfterStart {
  all h: Handler | h.accepts not in SystemConfiguration.^(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check servedOnlyAfterStart
```

SPEC-PIPE-002: `SelectedAlias.*flow` is everything tenant resolution leads to, so a started deployment must not be in
it. A stage before start that needed a selected alias or a resolved tenant, such as one taking tenant configuration,
would put it there.

```alloy
-- SPEC-PIPE-002
assert startNeedsNoTenant { StartedDeployment not in SelectedAlias.*flow }
-- SPEC-PIPE-002
check startNeedsNoTenant
```

SPEC-SECRET-003: `*flow.ResolvedTenant` is the resolved tenant and everything that leads to it, which is all of tenant
resolution, so client authentication must not be in it. A stage that took tenant configuration from client
authentication, or a configuration cache that needed a secret to give a resolved tenant, would put it there.

```alloy
-- SPEC-SECRET-003
assert resolutionNeedsNoSecret { ClientAuthentication not in *flow.ResolvedTenant }
-- SPEC-SECRET-003
check resolutionNeedsNoSecret
```

## Witnesses

Every handler accepts evidence some path from system configuration produces, so the claims are not true of a pipeline
that serves nothing.

```alloy
-- SPEC-TENANT-007, SPEC-PIPE-001, SPEC-PIPE-002, SPEC-TENANT-010, SPEC-SECRET-003
run everyHandlerReachable { all h: Handler | h.accepts in SystemConfiguration.^flow }
```
