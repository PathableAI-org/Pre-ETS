---
title: Request pipeline
---

# Request pipeline: which evidence each stage needs and gives

This is the one pipeline every request to Pre-ETS passes through, shared by every spec here. An ordering rule is stated
as evidence: a stage that must come after another needs something only the earlier stage gives. A feature adds its rows
to these tables in the same pull request as its spec, and the whole table is checked again.

The pipeline's own claims, such as SPEC-PIPE-001, are in the [spec index](README.md#pipeline-claims). The claims about
the tenant rows are in [tenant-resolution/README.md](tenant-resolution/README.md), and those about the admission rows in
[session-admission/README.md](session-admission/README.md).

These tables define their own words. A **stage** is one step of the pipeline; it needs one piece of **evidence** and
gives one. A **handler** answers a request and accepts one piece of evidence. Each evidence name, such as raw request,
selected alias, resolved tenant, admitted session or started deployment, means what the stage that gives it has
established.

| Stage                         | Needs                      | Gives                      |
| ----------------------------- | -------------------------- | -------------------------- |
| Validate system configuration | System configuration       | Valid system configuration |
| Start deployment              | Valid system configuration | Started deployment         |
| Receive request               | Started deployment         | Raw request                |
| Select tenant                 | Raw request                | Selected alias             |
| Take tenant configuration     | Selected alias             | Resolved tenant            |
| Admit session                 | Resolved tenant            | Admitted session           |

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
- **Admit session** compares the request's session with its resolved tenant and gives an admitted session, an
  authenticated user in that tenant, or ends the request as forbidden, unauthenticated or session unavailable, as the outcome table in
  [session-admission/admission.md](session-admission/admission.md) says. It needs a resolved tenant, so a session
  never stands in for tenant resolution.

| Handler                                       | Accepts          | Resource  |
| --------------------------------------------- | ---------------- | --------- |
| Protected pages, actions, protected endpoints | Admitted session | Protected |
| Sign-in, recovery, test routes                | Resolved tenant  | Public    |
| Assets, health checks                         | Raw request      | Public    |

The first two rows' handlers are tenant-dependent; so is any data lookup, since the tenant decides which tenant's data
it reads. Assets are the content-hashed build output. The third row's handlers are tenant-independent only while their
behavior needs no tenant: one that varies by tenant moves to the second row. Any other framework request is a
protected endpoint until it is designated public, and so takes an admitted session, and the tenant resolution that
leads to it.

A handler is protected unless it is designated public. Every handler outside the designated list accepts an admitted
session, so a new handler added without a designation fails the check below until it does.
[session-admission/rules.md](session-admission/rules.md) names the resources each public handler stands for.

```alloy
abstract sig Evidence {}
one sig SystemConfiguration, ValidSystemConfiguration, StartedDeployment, RawRequest, SelectedAlias, ResolvedTenant,
  AdmittedSession extends Evidence {}

abstract sig Stage { needs: one Evidence, gives: one Evidence }
one sig ValidateSystemConfiguration extends Stage {} { needs = SystemConfiguration and gives = ValidSystemConfiguration }
one sig StartDeployment extends Stage {} { needs = ValidSystemConfiguration and gives = StartedDeployment }
one sig ReceiveRequest extends Stage {} { needs = StartedDeployment and gives = RawRequest }
one sig SelectTenant extends Stage {} { needs = RawRequest and gives = SelectedAlias }
one sig TakeTenantConfiguration extends Stage {} { needs = SelectedAlias and gives = ResolvedTenant }
one sig AdmitSession extends Stage {} { needs = ResolvedTenant and gives = AdmittedSession }

abstract sig Handler { accepts: one Evidence }
abstract sig TenantDependent, TenantIndependent extends Handler {}
one sig ProtectedPages, Actions, ProtectedEndpoints extends TenantDependent {} { accepts = AdmittedSession }
one sig SignIn, Recovery, TestRoutes extends TenantDependent {} { accepts = ResolvedTenant }
one sig Assets, HealthChecks extends TenantIndependent {} { accepts = RawRequest }

fun designatedPublic: set Handler { SignIn + Recovery + TestRoutes + Assets + HealthChecks }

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

SPEC-SESSION-001: an admitted session is what admission gave only if admit session is the one stage that gives it.
Every handler outside the designated list then accepts an admitted session or something only it leads to, so no such
handler runs for a request admission did not admit.

```alloy
-- SPEC-SESSION-001
assert protectedNeedsAdmission {
  gives.AdmittedSession = AdmitSession
  all h: Handler - designatedPublic | h.accepts in AdmittedSession.*flow
}
-- SPEC-SESSION-001
check protectedNeedsAdmission
```

SPEC-SESSION-002: `flow - (Evidence -> ResolvedTenant)` removes every step into a resolved tenant, so no admitted
session is reachable from a raw request without one. A resolved tenant means tenant resolution gave it by the first
line of SPEC-TENANT-007's check, so together they say admission always follows tenant resolution.

```alloy
-- SPEC-SESSION-002
assert admissionNeedsResolvedTenant {
  AdmittedSession not in RawRequest.^(flow - (Evidence -> ResolvedTenant))
}
-- SPEC-SESSION-002
check admissionNeedsResolvedTenant
```

## Witnesses

Every handler accepts evidence some path from system configuration produces, so the claims are not true of a pipeline
that serves nothing.

```alloy
-- SPEC-TENANT-007, SPEC-PIPE-001, SPEC-PIPE-002, SPEC-TENANT-010, SPEC-SESSION-001, SPEC-SESSION-002
run everyHandlerReachable { all h: Handler | h.accepts in SystemConfiguration.^flow }
```
