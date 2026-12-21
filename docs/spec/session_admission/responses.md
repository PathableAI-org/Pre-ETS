---
title: Session admission responses
---

# Session admission: what does each admission outcome answer, for each kind of request?

Admission ends a request in one admission outcome; what the request gets back depends on that outcome and on the
request's kind: a [document entry](../../../GLOSSARY.md#sessions), an [action](../../../GLOSSARY.md#sessions), or
another [application request](../../../GLOSSARY.md#sessions). The [rules](rules.md#document-entries-and-application-requests)
say which requests are document entries. This file states the design as a response table and checks SPEC-SESSION-008
to 010, 041 and 042, from the [claim map](README.md#claim-map), and SPEC-SESSION-019, from the
[session lifetime claim map](../session_lifetime/README.md#claim-map), against it. Every signature the table uses is `one`, so the table has
exactly one instance and every check reads every cell. The admission outcomes are the four of the shared
[request model](../request/request.md), and the responses are those of the shared [response model](../request/response.md),
which this file opens. Every request to a protected resource is of exactly one kind, as the rules say, so a check
over every kind is a check over every resource that reaches admission.

```alloy
module session_admission/responses
open request/request
open request/response

abstract sig RequestKind {}
one sig DocumentEntry, Action, OtherApplicationRequest extends RequestKind {}

fun protectedContent: set Response { Served }
```

## The response table

| Request kind              | Admitted | Forbidden      | Unauthenticated  | Session unavailable |
| ------------------------- | -------- | -------------- | ---------------- | ------------------- |
| Document entry            | Served   | Forbidden page | Start sign-in    | Internal error      |
| Action                    | Served   | Forbidden page | Recovery content | Internal error      |
| Other application request | Served   | Forbidden page | Unauthorized     | Internal error      |

- An unauthenticated document entry starts its tenant's sign-in, as PREETS-SESSION-004 requires, whatever protected
  resource it enters; this spec names that cell, and [sign-in](../sign_in/README.md) says which tenant's identity
  provider the sign-in uses.
- An unauthenticated action gets recovery content with HTTP 401 and never starts sign-in, so a user who submitted a
  form sees why it was refused and chooses to sign in again.
- Any other unauthenticated application request, such as a prefetch of a protected page, an image the page loads or a
  session coordination call, gets HTTP 401 with no recovery content: it is not a page a person enters, so it never
  starts sign-in, and a request a page makes on its own never takes that page away to sign in. This row is a design
  choice that no requirement states.
- A forbidden request gets the same 403 page whatever its kind, since the session is valid and only the tenant is
  wrong.
- A request whose session the session store cannot answer for gets an internal error, HTTP 500, whatever its kind:
  the session's state is unknown, so the request is neither served nor told to sign in again.
- Only an admitted request is served. Recovery content, the forbidden page and the start of sign-in hold no protected
  content, as the [rules](rules.md) say of every response admission gives a refused request; that is reviewed, not
  checked, so this model takes only what serving gives as protected content.

```alloy
one sig Answer { response: RequestKind -> AdmissionOutcome -> Response }

fact responseTable {
  Answer.response =
      DocumentEntry           -> Admitted        -> Served
    + DocumentEntry           -> Forbidden       -> ForbiddenPage
    + DocumentEntry           -> Unauthenticated -> StartSignIn
    + Action                  -> Admitted        -> Served
    + Action                  -> Forbidden       -> ForbiddenPage
    + Action                  -> Unauthenticated -> RecoveryContent
    + OtherApplicationRequest -> Admitted        -> Served
    + OtherApplicationRequest -> Forbidden       -> ForbiddenPage
    + OtherApplicationRequest -> Unauthenticated -> Unauthorized
    + RequestKind -> SessionUnavailable -> InternalError
}
```

## Checks

Every cell has exactly one response. The checks of SPEC-SESSION-008 to 010, 041 and 042 rely on it, since `=` on a relation
passes over a missing cell only when the other side is empty too, and `!=` passes over it outright.

```alloy
-- SPEC-SESSION-008, SPEC-SESSION-009, SPEC-SESSION-010, SPEC-SESSION-019, SPEC-SESSION-041, SPEC-SESSION-042
assert exactlyOneResponse { all k: RequestKind, o: AdmissionOutcome | one Answer.response[k][o] }
-- SPEC-SESSION-008, SPEC-SESSION-009, SPEC-SESSION-010, SPEC-SESSION-019, SPEC-SESSION-041, SPEC-SESSION-042
check exactlyOneResponse
```

SPEC-SESSION-010: over every kind of request and every refusal, no response is one that serves the resource. It
ranges over session unavailable too; SPEC-SESSION-019's status check is what claims that outcome's response.

```alloy
-- SPEC-SESSION-010
assert refusedNeverServed {
  all k: RequestKind, o: AdmissionOutcome - Admitted | Answer.response[k][o] not in protectedContent
}
-- SPEC-SESSION-010
check refusedNeverServed
```

SPEC-SESSION-008: the response to an unauthenticated action has status 401. Starting sign-in is a redirect, so a
401 never starts it.

```alloy
-- SPEC-SESSION-008
assert unauthenticatedActionGets401 {
  Answer.response[Action][Unauthenticated].status = Http401
}
-- SPEC-SESSION-008
check unauthenticatedActionGets401
```

SPEC-SESSION-041: no kind of request but a document entry has an unauthenticated cell that starts sign-in, so neither
an action nor a request a page makes on its own ever replaces that page with sign-in.

```alloy
-- SPEC-SESSION-041
assert onlyDocumentEntryStartsSignIn {
  all k: RequestKind - DocumentEntry | Answer.response[k][Unauthenticated] != StartSignIn
}
-- SPEC-SESSION-041
check onlyDocumentEntryStartsSignIn
```

SPEC-SESSION-042: an unauthenticated document entry starts sign-in. Which tenant's sign-in it starts is the sign-in
start's, which [sign-in](../sign_in/README.md) holds as SPEC-SESSION-022: it takes the identity provider of the
request's resolved tenant.

```alloy
-- SPEC-SESSION-042
assert documentEntryStartsSignIn {
  Answer.response[DocumentEntry][Unauthenticated] = StartSignIn
}
-- SPEC-SESSION-042
check documentEntryStartsSignIn
```

SPEC-SESSION-009: over every kind of request.

```alloy
-- SPEC-SESSION-009
assert forbiddenAlways403 {
  all k: RequestKind | Answer.response[k][Forbidden].status = Http403
}
-- SPEC-SESSION-009
check forbiddenAlways403
```

SPEC-SESSION-019: over every kind of request.

```alloy
-- SPEC-SESSION-019
assert sessionUnavailableAlways500 {
  all k: RequestKind | Answer.response[k][SessionUnavailable].status = Http500
}
-- SPEC-SESSION-019
check sessionUnavailableAlways500
```

## Witnesses

Every response in the table is used, so the checks are not true of a table that answers everything one way.

```alloy
-- SPEC-SESSION-008, SPEC-SESSION-009, SPEC-SESSION-010, SPEC-SESSION-019, SPEC-SESSION-041, SPEC-SESSION-042
run everyResponseUsed {
  all r: Response | some k: RequestKind, o: AdmissionOutcome | Answer.response[k][o] = r
}
```
