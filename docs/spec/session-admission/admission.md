---
title: Session admission outcomes
---

# Session admission: does every protected request get exactly one admission outcome, and the right one?

Admission runs for every request to a protected resource once tenant resolution has resolved it, and ends it in one
admission outcome, as the glossary defines it. This file states the design as an outcome table and checks
SPEC-SESSION-003 to 007, from the [claim map](README.md#claim-map), against it.

## What the model holds

A request carries the tenant alias tenant resolution gave it, and at most one session. A session is bound to one user
and one tenant alias, and is valid or expired; a request whose session record is gone carries none. Each tenant alias
has its tenant configuration, and two tenants may hold identical configuration, so a comparison that read
configuration instead of aliases could mistake one tenant for another.

```alloy
sig TenantAlias { configuration: one TenantConfiguration }
sig TenantConfiguration {}
sig User {}

abstract sig SessionState {}
one sig Valid, Expired extends SessionState {}

sig Session {
  user: one User,
  tenant: one TenantAlias,
  state: one SessionState
}

abstract sig AdmissionOutcome {}
one sig Admitted, Forbidden, Unauthenticated extends AdmissionOutcome {}

sig Request {
  resolvedTenant: one TenantAlias,
  session: lone Session,
  outcome: set AdmissionOutcome,
  runsAs: set User,
  runsIn: set TenantAlias
}

pred validSession[r: Request] { some r.session and r.session.state = Valid }
```

## The outcome table

This is the design. Each row has a condition and the outcome it gives.

- Admission checks for a valid session before it compares tenants, since there is nothing to compare without one. An
  expired session is no session, so it is unauthenticated whichever tenant it named (row 1).
- A valid session of another tenant is forbidden, not unauthenticated: the user is signed in, only not to this tenant
  (row 2). It compares tenant aliases, which identify tenants, never their tenant configuration.

| Row | Condition                                                     | Outcome         |
| --- | ------------------------------------------------------------- | --------------- |
| 1   | No session, or an expired one                                 | Unauthenticated |
| 2   | A valid session whose tenant differs from the resolved tenant | Forbidden       |
| 3   | A valid session whose tenant is the resolved tenant           | Admitted        |

```alloy
pred row1[r: Request] { not validSession[r] }
pred row2[r: Request] { validSession[r] and r.session.tenant != r.resolvedTenant }
pred row3[r: Request] { validSession[r] and r.session.tenant = r.resolvedTenant }

fun tableOutcome[r: Request]: set AdmissionOutcome {
    (row1[r] => Unauthenticated else none)
  + (row2[r] => Forbidden else none)
  + (row3[r] => Admitted else none)
}

fact outcomeTable { all r: Request | r.outcome = tableOutcome[r] }
```

A request with a valid session carries its session's user and the tenant tenant resolution gave it; a request without
one carries neither. The hand-over is stated apart from the rows, so a row that admits the wrong case shows in what the
request runs as. That only an admitted request reaches a protected handler at all is SPEC-SESSION-001, in the
[pipeline](../pipeline.md).

```alloy
fact handOver {
  all r: Request | r.runsAs = (validSession[r] => r.session.user else none)
  all r: Request | r.runsIn = (validSession[r] => r.resolvedTenant else none)
}
```

## Checks

Each check quantifies over every request within scope. None of them names a row.

SPEC-SESSION-003: `one r.outcome` holds only if exactly one row matches each request. The checks of SPEC-SESSION-004
and 005 rely on it, since `in` and `not in` pass over a request with no outcome.

```alloy
-- SPEC-SESSION-003
assert exactlyOneOutcome { all r: Request | one r.outcome }
-- SPEC-SESSION-003
check exactlyOneOutcome for 3
```

SPEC-SESSION-004: tenants are told apart by alias. A row that compared tenant configuration instead would leave a
request on the session of another tenant with the same configuration admitted, or with no outcome at all, which the
check of SPEC-SESSION-003 catches.

```alloy
-- SPEC-SESSION-004
assert otherTenantNeverAdmitted {
  all r: Request | (some r.session and r.session.tenant != r.resolvedTenant) implies Admitted not in r.outcome
}
-- SPEC-SESSION-004
check otherTenantNeverAdmitted for 3
```

SPEC-SESSION-005: with exactly one outcome per request, this leaves admitted as the only outcome for a valid session of
the request's own tenant, so a row that refused it fails the check.

```alloy
-- SPEC-SESSION-005
assert ownTenantNeverRefused {
  all r: Request | (validSession[r] and r.session.tenant = r.resolvedTenant)
    implies no r.outcome & (Forbidden + Unauthenticated)
}
-- SPEC-SESSION-005
check ownTenantNeverRefused for 3
```

SPEC-SESSION-006: the check covers an expired session of another tenant, which a table that compared tenants first
would answer as forbidden.

```alloy
-- SPEC-SESSION-006
assert noValidSessionIsUnauthenticated {
  all r: Request | not validSession[r] implies r.outcome = Unauthenticated
}
-- SPEC-SESSION-006
check noValidSessionIsUnauthenticated for 3
```

SPEC-SESSION-007: an admitted request runs as exactly one user, its session's, and in exactly its resolved tenant, so
a row that admitted a request with no valid session fails it. For an admitted request the session's tenant is the
resolved tenant, by SPEC-SESSION-004, so taking either one runs the request in the same tenant.

```alloy
-- SPEC-SESSION-007
assert admittedRunsAsSessionUser {
  all r: Request | Admitted in r.outcome
    implies (validSession[r] and r.runsAs = r.session.user and r.runsIn = r.resolvedTenant)
}
-- SPEC-SESSION-007
check admittedRunsAsSessionUser for 3
```

## Scope

Requests don't interact in this model. Three of each signature give two tenant aliases that share one tenant
configuration and a third alias, a valid and an expired session of different tenants and users, and a request with no
session, at once. Every check is exhaustive within scope 3.

## Witnesses

Each outcome is reachable, so the checks are not true of a table that never admits or never refuses.

```alloy
-- SPEC-SESSION-003, SPEC-SESSION-005, SPEC-SESSION-007
run admittedOnOwnTenant {
  some r: Request | Admitted in r.outcome and some r.runsAs
} for 3

-- SPEC-SESSION-004
run otherTenantWithSameConfigurationForbidden {
  some r: Request | validSession[r] and r.session.tenant != r.resolvedTenant
    and r.session.tenant.configuration = r.resolvedTenant.configuration and Forbidden in r.outcome
} for 3

-- SPEC-SESSION-006
run expiredSessionOfOtherTenantUnauthenticated {
  some r: Request | r.session.state = Expired and r.session.tenant != r.resolvedTenant
    and Unauthenticated in r.outcome
} for 3

-- SPEC-SESSION-006
run missingSessionUnauthenticated {
  some r: Request | no r.session and Unauthenticated in r.outcome
} for 3
```
