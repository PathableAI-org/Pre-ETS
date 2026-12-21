---
title: System claims
---

# System: what must hold of a request across tenant resolution, session admission and the callback?

Each feature file states one decision table and checks the claims about it. A claim that names the outcomes of more
than one feature belongs to no feature folder, as the `formal-specs` layout rule for the composition file sets, and the
hand-over between features is checked in neither: [outcomes.md](tenant_resolution/outcomes.md) knows no admission, and
[admission.md](session_admission/admission.md) checks only requests that resolution resolved, taking their resolved
tenant as given and guarding on `resolved` in a fact, not in a check. This file opens every feature's decision tables,
so the facts of each hold at once, and checks the two claims about that hand-over, from the
[claim map](README.md#system-claims).

## What the model holds

The model is the shared [tenancy](request/tenancy.md), [session](request/session.md) and [request](request/request.md) models,
with the outcome tables of [outcomes.md](tenant_resolution/outcomes.md) and [admission.md](session_admission/admission.md)
as facts over one set of requests: resolution sets each request's `outcome` and `configuration`, the shared request
model sets a resolved request's `resolvedTenant` to its selected alias, and admission then sets its `admissionOutcome`.
The response tables of [responses.md](session_admission/responses.md) and the callback's tables in
[callback.md](sign_in/callback.md) are opened too, so the witnesses show that the facts of every table are satisfiable
together. Each file is opened under an alias, so that a name two files declare, such as `tableOutcome`, can be read as
one file's.

```alloy
module system
open request/tenancy
open request/session
open request/request
open tenant_resolution/outcomes as resolution
open session_admission/admission as admission
open session_admission/responses as responses
open sign_in/callback as callback
```

## Claims

SPEC-SYS-001: an admitted request was resolved, and its session belongs to the tenant resolution selected. Admission
compares the session's tenant with the request's resolved tenant, and only on a request it takes as resolved; the shared
request model says a resolved request's tenant is its selected alias. The claim holds only while admission's guard and
that hand-over agree, and no feature file checks either: admission's checks range over resolved requests only, and the
request model's fact is assumed, not checked. The outcome table of resolution plays no part in this claim. A request
whose host names another alias than the static one is selected as the static alias, so the check ranges over static
mode.

```alloy
-- SPEC-SYS-001
assert admittedWasResolvedToItsSessionTenant {
  all r: Request | Admitted in r.admissionOutcome implies
    (Resolved in r.outcome and some r.session and r.session.tenant = selectedAlias[r])
}
-- SPEC-SYS-001
check admittedWasResolvedToItsSessionTenant for 2
```

SPEC-SYS-002: no request is admitted while the configuration directory is unusable. Resolution refuses every request it
selects an alias for in an unusable directory, and admission admits only a resolved request, so the claim needs both
tables. No row of either states it.

```alloy
-- SPEC-SYS-002
assert unusableDirectoryAdmitsNoRequest {
  Deployment.directory = Unusable implies no r: Request | Admitted in r.admissionOutcome
}
-- SPEC-SYS-002
check unusableDirectoryAdmitsNoRequest for 2
```

## Scope

Scope 2 is the smallest that tells apart the cases the claims name: two tenant aliases, so that in static mode a
request's host can name an alias other than the static one, and a session can be of another tenant than its request's;
and two requests, sessions and tenant files. Every check is exhaustive within it, and the witnesses run at the same
scope.

## Witnesses

Admission and resolution are reachable together in each mode, and a request is refused by either, so the checks are not
true of tables that never admit or never refuse.

```alloy
-- SPEC-SYS-001
run admittedInHostMode {
  Deployment.mode = HostMode
  some r: Request | Admitted in r.admissionOutcome
} for 2

-- SPEC-SYS-001
run admittedInStaticModeUnderOtherHost {
  Deployment.mode = StaticMode
  some r: Request | some r.hostAlias and r.hostAlias != Deployment.staticAlias and Admitted in r.admissionOutcome
} for 2

-- SPEC-SYS-001
run resolvedButRefusedByAdmission {
  some r: Request | Resolved in r.outcome and Forbidden in r.admissionOutcome
} for 2

-- SPEC-SYS-002
run unusableDirectoryNotAdmitted {
  Deployment.directory = Unusable
  some r: Request | ConfigurationFailure in r.outcome and Admitted not in r.admissionOutcome
} for 2
```
