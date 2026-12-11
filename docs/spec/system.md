---
title: System claims
---

# System: what must hold of a request across tenant resolution, session admission and the callback?

Each feature file states one decision table and checks the claims about it. A claim that spans two tables has no home
in either: [outcomes.md](tenant_resolution/outcomes.md) knows no admission, and [admission.md](session_admission/admission.md)
takes the resolved tenant as given and guards on `resolved` in a fact, not in a check. This file opens every feature's
decision tables, so the facts of each hold at once, and checks the two claims that need them together, from the
[claim map](README.md#system-claims).

## What the model holds

The model is the shared [tenancy](model/tenancy.md), [session](model/session.md) and [request](model/request.md) models,
with the outcome tables of [outcomes.md](tenant_resolution/outcomes.md) and [admission.md](session_admission/admission.md)
as facts over one set of requests: resolution sets each request's `outcome`, `configuration` and `resolvedTenant`, and
admission then sets its `admissionOutcome`. The response tables of [responses.md](session_admission/responses.md) and
the callback's tables in [callback.md](sign_in/callback.md) are opened too, so the model checks that every table composes
with the others: no two of them declare the same name, and their facts are satisfiable together. Their opened names are
aliases, so a row or an assertion of one never reads as another's.

```alloy
module system
open model/tenancy
open model/session
open model/request
open tenant_resolution/outcomes as resolution
open session_admission/admission as admission
open session_admission/responses as responses
open sign_in/callback as callback
```

## Claims

SPEC-SYS-001: an admitted request was resolved, and its session belongs to the tenant resolution selected. Admission
takes the resolved tenant as given and compares the session's tenant with it, and resolution selects an alias from the
host or the static alias, so only the two tables together say that the session is of the tenant the deployment selected
for the request, in static mode as in host mode. A request whose host names another alias than the static one is
selected as the static alias, so the check ranges over static mode.

```alloy
-- SPEC-SYS-001
assert admittedWasResolvedToItsSessionTenant {
  all r: Request | Admitted in r.admissionOutcome implies
    (Resolved in r.outcome and some r.session and r.session.tenant = selectedAlias[r])
}
-- SPEC-SYS-001
check admittedWasResolvedToItsSessionTenant for 3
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
check unusableDirectoryAdmitsNoRequest for 3
```

A third claim, that a callback and a request get the same status when the session store cannot answer, needs no check
here. [responses.md](session_admission/responses.md) (SPEC-SESSION-019) and [callback.md](sign_in/callback.md)
(SPEC-SESSION-031) each pin that status to HTTP 500, so it follows from those two checks.

## Scope

Scope 3 is the smallest that tells apart the cases the claims name: two tenant aliases, so that in static mode a
request's host can name an alias other than the static one, and a third for a session of a further tenant; and a
request, a session and a tenant file for each. Every check is exhaustive within it, and the witnesses run at the same
scope.

## Witnesses

Admission and resolution are reachable together in each mode, and a request is refused by either, so the checks are not
true of tables that never admit or never refuse.

```alloy
-- SPEC-SYS-001
run admittedInHostMode {
  Deployment.mode = HostMode
  some r: Request | Admitted in r.admissionOutcome
} for 3

-- SPEC-SYS-001
run admittedInStaticModeUnderOtherHost {
  Deployment.mode = StaticMode
  some r: Request | some r.hostAlias and r.hostAlias != Deployment.staticAlias and Admitted in r.admissionOutcome
} for 3

-- SPEC-SYS-001
run resolvedButRefusedByAdmission {
  some r: Request | Resolved in r.outcome and Forbidden in r.admissionOutcome
} for 3

-- SPEC-SYS-002
run unusableDirectoryNotAdmitted {
  Deployment.directory = Unusable
  some r: Request | ConfigurationFailure in r.outcome and Admitted not in r.admissionOutcome
} for 3
```
