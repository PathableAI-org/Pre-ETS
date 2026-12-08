---
title: Session admission responses
---

# Session admission: what does each admission outcome answer, for each kind of resource?

Admission ends a request in one admission outcome; what the request gets back depends on that outcome and on the
kind of protected resource it asked for. This file states the design as a response table and checks SPEC-SESSION-001,
008 and 009, from the [claim map](README.md#claim-map), against it. Every signature is `one`, so the table has exactly
one instance and every check reads every cell.

```alloy
abstract sig ResourceKind {}
one sig Page, Action, Endpoint extends ResourceKind {}

abstract sig AdmissionOutcome {}
one sig Admitted, Forbidden, Unauthenticated extends AdmissionOutcome {}

abstract sig Status {}
one sig HandlerStatus, Http401, Http403, SignInRedirect extends Status {}

abstract sig Response { status: one Status }
one sig Served extends Response {} { status = HandlerStatus }
one sig ForbiddenPage extends Response {} { status = Http403 }
one sig RecoveryContent extends Response {} { status = Http401 }
one sig StartSignIn extends Response {} { status = SignInRedirect }
one sig Unauthorized extends Response {} { status = Http401 }

fun protectedContent: set Response { Served }
```

## The response table

| Resource | Admitted | Forbidden      | Unauthenticated  |
| -------- | -------- | -------------- | ---------------- |
| Page     | Served   | Forbidden page | Start sign-in    |
| Action   | Served   | Forbidden page | Recovery content |
| Endpoint | Served   | Forbidden page | Unauthorized     |

- An unauthenticated page starts its tenant's sign-in, as PREETS-SESSION-004 requires; this spec names that row and
  does not check sign-in.
- An unauthenticated action gets recovery content with HTTP 401 and never starts sign-in, so a user who submitted a
  form sees why it was refused and chooses to sign in again.
- An unauthenticated endpoint gets HTTP 401 with no recovery content: nothing there shows a page to explain it.
- A forbidden request gets the same 403 page whatever it asked for, since the session is valid and only the tenant is
  wrong.
- Only an admitted request is served. Recovery content, the forbidden page and the start of sign-in hold no protected
  content.

```alloy
one sig Answer { response: ResourceKind -> AdmissionOutcome -> Response }

fact responseTable {
  Answer.response =
      Page     -> Admitted        -> Served
    + Page     -> Forbidden       -> ForbiddenPage
    + Page     -> Unauthenticated -> StartSignIn
    + Action   -> Admitted        -> Served
    + Action   -> Forbidden       -> ForbiddenPage
    + Action   -> Unauthenticated -> RecoveryContent
    + Endpoint -> Admitted        -> Served
    + Endpoint -> Forbidden       -> ForbiddenPage
    + Endpoint -> Unauthenticated -> Unauthorized
}
```

## Checks

Every cell has exactly one response. The checks of SPEC-SESSION-008 and 009 rely on it, since `=` on a relation
passes over a missing cell only when the other side is empty too, and `!=` passes over it outright.

```alloy
-- SPEC-SESSION-001, SPEC-SESSION-008, SPEC-SESSION-009
assert exactlyOneResponse { all k: ResourceKind, o: AdmissionOutcome | one Answer.response[k][o] }
-- SPEC-SESSION-001, SPEC-SESSION-008, SPEC-SESSION-009
check exactlyOneResponse
```

SPEC-SESSION-001 is held by the [pipeline](../pipeline.md); this check holds its response side, that a refused request
gets back no protected content, whatever resource it asked for.

```alloy
-- SPEC-SESSION-001
assert refusedNeverServed {
  all k: ResourceKind, o: AdmissionOutcome - Admitted | Answer.response[k][o] not in protectedContent
}
-- SPEC-SESSION-001
check refusedNeverServed
```

SPEC-SESSION-008: a row that started sign-in for an action, or answered it with anything but 401, fails the check.

```alloy
-- SPEC-SESSION-008
assert unauthenticatedActionGets401 {
  Answer.response[Action][Unauthenticated].status = Http401
  Answer.response[Action][Unauthenticated] != StartSignIn
}
-- SPEC-SESSION-008
check unauthenticatedActionGets401
```

SPEC-SESSION-009: over every kind of resource, so a kind that answered forbidden with sign-in or 401 fails it.

```alloy
-- SPEC-SESSION-009
assert forbiddenAlways403 {
  all k: ResourceKind | Answer.response[k][Forbidden].status = Http403
}
-- SPEC-SESSION-009
check forbiddenAlways403
```

## Witnesses

Every response in the table is used, so the checks are not true of a table that answers everything one way.

```alloy
-- SPEC-SESSION-001, SPEC-SESSION-008, SPEC-SESSION-009
run everyResponseUsed {
  all r: Response | some k: ResourceKind, o: AdmissionOutcome | Answer.response[k][o] = r
}
```
