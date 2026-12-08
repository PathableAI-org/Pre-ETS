---
title: Session admission outcomes
---

# Session admission: does every request to a protected resource get exactly one admission outcome, and the right one?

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
  carriedUser: set User,
  carriedTenant: set TenantAlias
}

pred validSession[r: Request] { some r.session and r.session.state = Valid }

pred ownTenantSession[r: Request] { some r.session and r.session.tenant = r.resolvedTenant }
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
one carries neither. A handler runs with what a request carries only once it is admitted, which is SPEC-SESSION-001 in
the [pipeline](../pipeline.md). The hand-over is stated apart from the rows, so the check of SPEC-SESSION-007 reads
what an admitted request carries from it, not from the row that admitted it.

```alloy
fact handOver {
  all r: Request | r.carriedUser = (validSession[r] => r.session.user else none)
  all r: Request | r.carriedTenant = (validSession[r] => r.resolvedTenant else none)
}
```

## Checks

Each check quantifies over every request within scope. None of them names a row.

SPEC-SESSION-003: `one r.outcome` holds only if exactly one row matches each request. The check of SPEC-SESSION-004
relies on it, since `not in` passes over a request with no outcome.

```alloy
-- SPEC-SESSION-003
assert exactlyOneOutcome { all r: Request | one r.outcome }
-- SPEC-SESSION-003
check exactlyOneOutcome for 2
```

SPEC-SESSION-004: tenants are told apart by alias, so a request on the session of another tenant is never admitted,
even when both tenants hold the same tenant configuration.

```alloy
-- SPEC-SESSION-004
assert otherTenantNeverAdmitted {
  all r: Request | (some r.session and not ownTenantSession[r]) implies Admitted not in r.outcome
}
-- SPEC-SESSION-004
check otherTenantNeverAdmitted for 2
```

SPEC-SESSION-005: any two requests that agree on whether their session is valid and whether it is of their own tenant
end in the same outcome, whatever users, tenants or tenant configuration they differ in.

```alloy
-- SPEC-SESSION-005
assert outcomeDependsOnlyOnValidityAndTenant {
  all r1, r2: Request |
    ((validSession[r1] iff validSession[r2]) and (ownTenantSession[r1] iff ownTenantSession[r2]))
      implies r1.outcome = r2.outcome
}
-- SPEC-SESSION-005
check outcomeDependsOnlyOnValidityAndTenant for 2
```

SPEC-SESSION-006: any two requests that agree on whether their session is valid are both unauthenticated or both not,
whichever tenants they and their sessions name.

```alloy
-- SPEC-SESSION-006
assert unauthenticatedIgnoresTenants {
  all r1, r2: Request | (validSession[r1] iff validSession[r2])
    implies (Unauthenticated in r1.outcome iff Unauthenticated in r2.outcome)
}
-- SPEC-SESSION-006
check unauthenticatedIgnoresTenants for 2
```

SPEC-SESSION-007: an admitted request has a valid session, and carries exactly its session's user and its resolved
tenant. For an admitted request the session's tenant is the resolved tenant, by SPEC-SESSION-004, so the tenant half
holds whichever of the two the hand-over takes.

```alloy
-- SPEC-SESSION-007
assert admittedRunsAsSessionUser {
  all r: Request | Admitted in r.outcome
    implies (validSession[r] and r.carriedUser = r.session.user and r.carriedTenant = r.resolvedTenant)
}
-- SPEC-SESSION-007
check admittedRunsAsSessionUser for 2
```

## Scope

Scope 2 is the smallest that tells apart every case the claims name: two tenant aliases sharing one tenant
configuration, so a comparison of configuration shows; a session of the other tenant, valid or expired; two users; and
two requests, which SPEC-SESSION-005 and 006 compare. Every check is exhaustive within it. The witnesses run at scope 3
so that one instance shows several cases at once.

## Witnesses

Each outcome is reachable, so the checks are not true of a table that never admits or never refuses.

```alloy
-- SPEC-SESSION-003, SPEC-SESSION-005, SPEC-SESSION-007
run admittedOnOwnTenant {
  some r: Request | Admitted in r.outcome and some r.carriedUser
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
