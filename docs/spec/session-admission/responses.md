---
title: Session admission responses
---

# Session admission: what does each admission outcome answer, for each kind of resource?

Admission ends a request in one admission outcome; what the request gets back depends on that outcome and on the
kind of protected resource it asked for. This file states the design as a response table and checks SPEC-SESSION-008
to 010, from the [claim map](README.md#claim-map), and SPEC-SESSION-019, from the
[session lifetime claim map](../session-lifetime/README.md#claim-map), against it. Every signature is `one`, so the table has exactly
one instance and every check reads every cell. The admission outcomes are the four of
[admission.md](admission.md), declared again here because Alloy can't open a module from a folder whose name has a
hyphen.

```alloy
abstract sig ResourceKind {}
one sig Page, Action, Endpoint extends ResourceKind {}

abstract sig AdmissionOutcome {}
one sig Admitted, Forbidden, Unauthenticated, SessionUnavailable extends AdmissionOutcome {}

abstract sig Status {}
one sig HandlerStatus, Http401, Http403, Http500, SignInRedirect extends Status {}

abstract sig Response { status: one Status }
one sig Served extends Response {} { status = HandlerStatus }
one sig ForbiddenPage extends Response {} { status = Http403 }
one sig RecoveryContent extends Response {} { status = Http401 }
one sig StartSignIn extends Response {} { status = SignInRedirect }
one sig Unauthorized extends Response {} { status = Http401 }
one sig InternalError extends Response {} { status = Http500 }

fun protectedContent: set Response { Served }
```

## The response table

| Resource | Admitted | Forbidden      | Unauthenticated  | Session unavailable |
| -------- | -------- | -------------- | ---------------- | ------------------- |
| Page     | Served   | Forbidden page | Start sign-in    | Internal error      |
| Action   | Served   | Forbidden page | Recovery content | Internal error      |
| Endpoint | Served   | Forbidden page | Unauthorized     | Internal error      |

- An unauthenticated page starts its tenant's sign-in, as PREETS-SESSION-004 requires; this spec names that row and
  does not check sign-in.
- An unauthenticated action gets recovery content with HTTP 401 and never starts sign-in, so a user who submitted a
  form sees why it was refused and chooses to sign in again.
- An unauthenticated endpoint gets HTTP 401 with no recovery content: nothing there shows a page to explain it. This
  row is a design choice that no requirement states.
- A forbidden request gets the same 403 page whatever it asked for, since the session is valid and only the tenant is
  wrong.
- A request whose session the session store cannot answer for gets an internal error, HTTP 500, whatever it asked
  for: the session's state is unknown, so the request is neither served nor told to sign in again.
- Only an admitted request is served. Recovery content, the forbidden page and the start of sign-in hold no protected
  content, as the [rules](rules.md) say of every response admission gives a refused request; that is reviewed, not
  checked, so this model takes only what serving gives as protected content.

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
    + ResourceKind -> SessionUnavailable -> InternalError
}
```

## Checks

Every cell has exactly one response. The checks of SPEC-SESSION-008 to 010 rely on it, since `=` on a relation
passes over a missing cell only when the other side is empty too, and `!=` passes over it outright.

```alloy
-- SPEC-SESSION-008, SPEC-SESSION-009, SPEC-SESSION-010, SPEC-SESSION-019
assert exactlyOneResponse { all k: ResourceKind, o: AdmissionOutcome | one Answer.response[k][o] }
-- SPEC-SESSION-008, SPEC-SESSION-009, SPEC-SESSION-010, SPEC-SESSION-019
check exactlyOneResponse
```

SPEC-SESSION-010: over every kind of resource and every refusal, no response is one that serves the resource. It
ranges over session unavailable too; SPEC-SESSION-019's status check is what claims that outcome's response.

```alloy
-- SPEC-SESSION-010
assert refusedNeverServed {
  all k: ResourceKind, o: AdmissionOutcome - Admitted | Answer.response[k][o] not in protectedContent
}
-- SPEC-SESSION-010
check refusedNeverServed
```

SPEC-SESSION-008: the response to an unauthenticated action has status 401. Starting sign-in has its own status, so a
401 never starts it.

```alloy
-- SPEC-SESSION-008
assert unauthenticatedActionGets401 {
  Answer.response[Action][Unauthenticated].status = Http401
}
-- SPEC-SESSION-008
check unauthenticatedActionGets401
```

SPEC-SESSION-009: over every kind of resource.

```alloy
-- SPEC-SESSION-009
assert forbiddenAlways403 {
  all k: ResourceKind | Answer.response[k][Forbidden].status = Http403
}
-- SPEC-SESSION-009
check forbiddenAlways403
```

SPEC-SESSION-019: over every kind of resource.

```alloy
-- SPEC-SESSION-019
assert sessionUnavailableAlways500 {
  all k: ResourceKind | Answer.response[k][SessionUnavailable].status = Http500
}
-- SPEC-SESSION-019
check sessionUnavailableAlways500
```

## Witnesses

Every response in the table is used, so the checks are not true of a table that answers everything one way.

```alloy
-- SPEC-SESSION-008, SPEC-SESSION-009, SPEC-SESSION-010, SPEC-SESSION-019
run everyResponseUsed {
  all r: Response | some k: ResourceKind, o: AdmissionOutcome | Answer.response[k][o] = r
}
```
