---
title: Request pipeline
---

# Request pipeline: which evidence each stage needs and gives

This is the one pipeline every request to Pre-ETS passes through, shared by every spec here. An ordering rule is stated
as evidence: a stage that must come after another needs something only the earlier stage gives. A feature adds its rows
to these tables in the same pull request as its spec, and the whole table is checked again.

The pipeline's own claims, such as SPEC-PIPE-001, are in the [spec index](README.md#pipeline-claims). The
tenant-resolution spec added the tenant rows, and [tenant-resolution/README.md](tenant-resolution/README.md) holds their
claims.

| Stage                         | Needs                      | Gives                      |
| ----------------------------- | -------------------------- | -------------------------- |
| Validate system configuration | System configuration       | Valid system configuration |
| Start deployment              | Valid system configuration | Started deployment         |
| Receive request               | Started deployment         | Raw request                |
| Select tenant                 | Raw request                | Selected alias             |
| Read tenant file              | Selected alias             | Resolved tenant            |

- **Validate system configuration** applies the rule SPEC-TENANT-008, and the deployment stops there when the system
  configuration is invalid.
- **Start deployment** starts serving only with valid system configuration.
- **Select tenant** selects the tenant alias (SPEC-TENANT-001, SPEC-TENANT-002), or ends the request as tenant not
  found.
- **Read tenant file** reads the selected alias's tenant file, and gives a resolved tenant or ends the request as tenant
  not found or configuration failure, as the outcome table in
  [tenant-resolution/outcomes.md](tenant-resolution/outcomes.md) says.

| Handler                                              | Accepts         |
| ---------------------------------------------------- | --------------- |
| Authenticated pages, sign-in, tenant diagnostic view | Resolved tenant |
| Assets, framework requests, health checks            | Raw request     |

The first row's handlers are tenant-dependent; so is any data lookup, since the tenant decides which tenant's data it
reads. The second row's handlers are tenant-independent only while their behavior needs no tenant: an asset or
framework request that varies by tenant moves to the first row.

```alloy
abstract sig Evidence {}
one sig SystemConfiguration, ValidSystemConfiguration, StartedDeployment, RawRequest, SelectedAlias, ResolvedTenant extends Evidence {}

abstract sig Stage { needs: one Evidence, gives: one Evidence }
one sig ValidateSystemConfiguration extends Stage {} { needs = SystemConfiguration and gives = ValidSystemConfiguration }
one sig StartDeployment extends Stage {} { needs = ValidSystemConfiguration and gives = StartedDeployment }
one sig ReceiveRequest extends Stage {} { needs = StartedDeployment and gives = RawRequest }
one sig SelectTenant extends Stage {} { needs = RawRequest and gives = SelectedAlias }
one sig ReadTenantFile extends Stage {} { needs = SelectedAlias and gives = ResolvedTenant }

abstract sig Handler { accepts: one Evidence }
abstract sig TenantDependent, TenantIndependent extends Handler {}
one sig AuthenticatedPages, SignIn, TenantDiagnosticView extends TenantDependent {} { accepts = ResolvedTenant }
one sig Assets, FrameworkRequests, HealthChecks extends TenantIndependent {} { accepts = RawRequest }

fun flow: Evidence -> Evidence { ~needs.gives }
```

## Claims

SPEC-TENANT-007, as two conditions on the table. Every tenant-dependent handler accepts a resolved tenant or something
only it leads to. And a resolved tenant comes only from tenant resolution: no path from a raw request reaches it without
selecting a tenant, so a stage that hands out a resolved tenant some other way breaks the second condition.

```alloy
-- SPEC-TENANT-007
assert tenantDependentNeedsResolvedTenant {
  ResolvedTenant not in RawRequest.^(flow - (Evidence -> SelectedAlias))
  all h: TenantDependent | h.accepts in ResolvedTenant.*flow
}
-- SPEC-TENANT-007
check tenantDependentNeedsResolvedTenant
```

SPEC-TENANT-009: no tenant-independent handler accepts anything tenant resolution leads to.

```alloy
-- SPEC-TENANT-009
assert tenantIndependentSkipsResolution {
  all h: TenantIndependent | h.accepts not in SelectedAlias.*flow
}
-- SPEC-TENANT-009
check tenantIndependentSkipsResolution
```

SPEC-PIPE-001: no handler accepts anything that some path from system configuration reaches without validating it.

```alloy
-- SPEC-PIPE-001
assert servedOnlyAfterStart {
  all h: Handler | h.accepts not in SystemConfiguration.^(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check servedOnlyAfterStart
```

## Witnesses

Every handler accepts evidence some path from system configuration produces, so the claims are not true of a pipeline
that serves nothing.

```alloy
-- SPEC-TENANT-007, SPEC-PIPE-001, SPEC-TENANT-009
run everyHandlerReachable { all h: Handler | h.accepts in SystemConfiguration.^flow }
```
