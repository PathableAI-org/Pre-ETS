---
title: Session admission outcomes
---

# Session admission: does every request to a protected resource get exactly one admission outcome, and the right one?

Admission runs for every request to a protected resource once tenant resolution has resolved it, and ends it in one
admission outcome, as the glossary defines it. This file states the design as an outcome table and checks
SPEC-SESSION-003 to 007, from the [claim map](README.md#claim-map), and SPEC-SESSION-020, from the
[session lifetime claim map](../session_lifetime/README.md#claim-map), against it.

## What the model holds

A request carries the tenant alias tenant resolution gave it, and at most one session. A session is bound to one user
and one tenant alias, and is valid, expired or unknown: unknown when the session store cannot answer for it. A request
whose session record is gone carries none. These come from the shared [tenancy](../model/tenancy.md),
[request](../model/request.md) and [session](../model/session.md) models, which this file opens. Each tenant alias has
the tenant configuration its valid tenant file holds, and two tenants may hold identical configuration, so a comparison
that read configuration instead of aliases could mistake one tenant for another.

The table sets the request's `admissionOutcome` and nothing else of the shared models. Its rows apply to a resolved
request, one tenant resolution resolved to a tenant; an unresolved request has no admission outcome.

```alloy
module session_admission/admission
open model/tenancy
open model/request
open model/session

pred resolved[r: Request] { Resolved in r.outcome and some r.resolvedTenant }

fun resolvedRequests: set Request { { r: Request | resolved[r] } }

pred validSession[r: Request] { some r.session and r.session.state = Valid }

pred unknownSession[r: Request] { some r.session and r.session.state = Unknown }

pred ownTenantSession[r: Request] { some r.session and r.session.tenant = r.resolvedTenant }
```

## The outcome table

This is the design. Each row has a condition and the outcome it gives.

- A session the session store cannot answer for is session unavailable, whatever tenant it may name: its state is
  unknown, so it is neither admitted nor refused as unauthenticated or forbidden (row 0).
- Admission checks for a valid session before it compares tenants, since there is nothing to compare without one. An
  expired session is no session, so it is unauthenticated whichever tenant it named (row 1).
- A valid session of another tenant is forbidden, not unauthenticated: the user is signed in, only not to this tenant
  (row 2). It compares tenant aliases, which identify tenants, never their tenant configuration.

| Row | Condition                                                     | Outcome             |
| --- | ------------------------------------------------------------- | ------------------- |
| 0   | A session the session store cannot answer for                 | Session unavailable |
| 1   | No session, or an expired one                                 | Unauthenticated     |
| 2   | A valid session whose tenant differs from the resolved tenant | Forbidden           |
| 3   | A valid session whose tenant is the resolved tenant           | Admitted            |

```alloy
pred row0[r: Request] { unknownSession[r] }
pred row1[r: Request] { not validSession[r] and not unknownSession[r] }
pred row2[r: Request] { validSession[r] and r.session.tenant != r.resolvedTenant }
pred row3[r: Request] { validSession[r] and r.session.tenant = r.resolvedTenant }

fun tableOutcome[r: Request]: set AdmissionOutcome {
    (row0[r] => SessionUnavailable else none)
  + (row1[r] => Unauthenticated else none)
  + (row2[r] => Forbidden else none)
  + (row3[r] => Admitted else none)
}

fact outcomeTable {
  all r: Request | r.admissionOutcome = (resolved[r] => tableOutcome[r] else none)
}
```

What an admitted request's handler runs with, its session's user and its resolved tenant, is a rule for the code in
[rules.md](rules.md), part of SPEC-SESSION-007. This model holds the part a wrong row can break: that only a valid
session is admitted.

## Checks

Each check quantifies over every resolved request within scope. None of them names a row.

SPEC-SESSION-003: `one r.admissionOutcome` holds only if exactly one row matches each request. The check of SPEC-SESSION-004
relies on it, since `not in` passes over a request with no outcome.

```alloy
-- SPEC-SESSION-003
assert exactlyOneOutcome { all r: resolvedRequests | one r.admissionOutcome }
-- SPEC-SESSION-003
check exactlyOneOutcome for 2
```

SPEC-SESSION-004: tenants are told apart by alias, so a request on the session of another tenant is never admitted,
even when both tenants hold the same tenant configuration.

```alloy
-- SPEC-SESSION-004
assert otherTenantNeverAdmitted {
  all r: resolvedRequests | (some r.session and not ownTenantSession[r]) implies Admitted not in r.admissionOutcome
}
-- SPEC-SESSION-004
check otherTenantNeverAdmitted for 2
```

SPEC-SESSION-005: any two requests that agree on whether their session is valid, whether the session store could answer
for it, and whether it is of their own tenant end in the same outcome, whatever users, tenants or tenant configuration they differ in. That a valid session of the
request's own tenant is admitted (PREETS-SESSION-005 AC1) follows from this check with the witness
`admittedOnOwnTenant`: some such request is admitted, so every one is, since they all agree on all three questions.

```alloy
-- SPEC-SESSION-005
assert outcomeDependsOnlyOnValidityAndTenant {
  all r1, r2: resolvedRequests |
    ((validSession[r1] iff validSession[r2]) and (unknownSession[r1] iff unknownSession[r2])
      and (ownTenantSession[r1] iff ownTenantSession[r2]))
      implies r1.admissionOutcome = r2.admissionOutcome
}
-- SPEC-SESSION-005
check outcomeDependsOnlyOnValidityAndTenant for 2
```

SPEC-SESSION-006: any two requests that agree on whether their session is valid and whether the session store could
answer for it are both unauthenticated or both not, whichever tenants they and their sessions name.

```alloy
-- SPEC-SESSION-006
assert unauthenticatedIgnoresTenants {
  all r1, r2: resolvedRequests | ((validSession[r1] iff validSession[r2]) and (unknownSession[r1] iff unknownSession[r2]))
    implies (Unauthenticated in r1.admissionOutcome iff Unauthenticated in r2.admissionOutcome)
}
-- SPEC-SESSION-006
check unauthenticatedIgnoresTenants for 2
```

SPEC-SESSION-007, in part: an admitted request always has a valid session. The rest of the claim is in
[rules.md](rules.md).

```alloy
-- SPEC-SESSION-007
assert admittedHasValidSession {
  all r: resolvedRequests | Admitted in r.admissionOutcome implies validSession[r]
}
-- SPEC-SESSION-007
check admittedHasValidSession for 2
```

SPEC-SESSION-020, from the [session lifetime claim map](../session_lifetime/README.md#claim-map): any two requests that
agree on whether the session store could answer for their session are both session unavailable or both not, whichever
tenants they and their sessions name.

```alloy
-- SPEC-SESSION-020
assert unavailableIgnoresTenants {
  all r1, r2: resolvedRequests | (unknownSession[r1] iff unknownSession[r2])
    implies (SessionUnavailable in r1.admissionOutcome iff SessionUnavailable in r2.admissionOutcome)
}
-- SPEC-SESSION-020
check unavailableIgnoresTenants for 2
```

## Scope

Scope 2 is the smallest that tells apart every case the claims name: two tenant files, named for two aliases,
holding one identical configuration, so a comparison of configuration shows; a session of the other tenant, valid, expired or unknown; two
users; and two requests, which SPEC-SESSION-005 and 006 compare, so two sessions in different states can be set side by
side. Every check is exhaustive within it, and the witnesses run at the
same scope.

## Witnesses

Each outcome is reachable, so the checks are not true of a table that never admits or never refuses.

```alloy
-- SPEC-SESSION-003, SPEC-SESSION-005, SPEC-SESSION-007
run admittedOnOwnTenant {
  some r: resolvedRequests | Admitted in r.admissionOutcome
} for 2

-- SPEC-SESSION-004
run otherTenantWithSameConfigurationForbidden {
  some r: resolvedRequests | validSession[r] and r.session.tenant != r.resolvedTenant
    and some configurationOf[r.resolvedTenant]
    and configurationOf[r.session.tenant] = configurationOf[r.resolvedTenant] and Forbidden in r.admissionOutcome
} for 2

-- SPEC-SESSION-006
run expiredSessionOfOtherTenantUnauthenticated {
  some r: resolvedRequests | r.session.state = Expired and r.session.tenant != r.resolvedTenant
    and Unauthenticated in r.admissionOutcome
} for 2

-- SPEC-SESSION-003, SPEC-SESSION-006
run unknownSessionOfOwnTenantUnavailable {
  some r: resolvedRequests | unknownSession[r] and ownTenantSession[r] and SessionUnavailable in r.admissionOutcome
} for 2

-- SPEC-SESSION-020
run unknownSessionOfOtherTenantUnavailable {
  some r: resolvedRequests | unknownSession[r] and not ownTenantSession[r] and SessionUnavailable in r.admissionOutcome
} for 2

-- SPEC-SESSION-006
run missingSessionUnauthenticated {
  some r: resolvedRequests | no r.session and Unauthenticated in r.admissionOutcome
} for 2
```
