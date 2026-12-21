---
title: Request model
---

# Request: what a request carries through resolution and admission

This shared model declares a request's resolution fields, its session and its admission outcome. It opens
[tenancy](tenancy.md) and [session](session.md), and feature files that decide a request's outcome open it, as
[outcomes.md](../tenant_resolution/outcomes.md) and [admission.md](../session_admission/admission.md) do.

## What the model holds

Each request carries the alias its host selects, or none; how a host selects an alias is the rule SPEC-TENANT-019 in
[rules.md](../tenant_resolution/rules.md). The feature that decides a request's outcome sets `outcome` and
`configuration`. A resolved request's tenant is its selected alias. A request carries at most one session; the
session admission feature, [admission.md](../session_admission/admission.md), sets `admissionOutcome`.

```alloy
module request/request
open request/tenancy
open request/session

abstract sig ResolutionOutcome {}
one sig Resolved, TenantNotFound, ConfigurationFailure extends ResolutionOutcome {}

abstract sig AdmissionOutcome {}
one sig Admitted, Forbidden, Unauthenticated, SessionUnavailable extends AdmissionOutcome {}

sig Request {
  hostAlias: lone TenantAlias,
  outcome: set ResolutionOutcome,
  configuration: set TenantConfiguration,
  resolvedTenant: lone TenantAlias,
  session: lone Session,
  admissionOutcome: set AdmissionOutcome
}
```

The selected alias is the static alias in static mode and the host's alias in host mode (SPEC-TENANT-002). The selected
file is the tenant file of the selected alias, if there is one.

```alloy
fun selectedAlias[r: Request]: lone TenantAlias {
  Deployment.mode = StaticMode => Deployment.staticAlias else r.hostAlias
}

fun selectedFile[r: Request]: lone TenantFile { selectedAlias[r].(Deployment.tenantFiles) }
```

A resolved request's tenant is its selected alias.

```alloy
fact resolvedTenantIsSelectedAlias {
  all r: Request | Resolved in r.outcome implies r.resolvedTenant = selectedAlias[r]
}
```

## Witness

A resolved request whose resolved tenant is its selected alias shows the fact is satisfiable.

```alloy
run resolvedRequestHasSelectedTenant {
  some r: Request | Resolved in r.outcome and some r.resolvedTenant and r.resolvedTenant = selectedAlias[r]
} for 3
```

A request that carries a session shows the declarations are satisfiable together.

```alloy
run requestWithSession { some r: Request | some r.session } for 3
```
