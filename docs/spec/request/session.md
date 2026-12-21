---
title: Session model
---

# Session: who is signed in, to which tenant, and in what state

This shared model declares users and sessions. It opens [tenancy](tenancy.md), and feature files that reason about a
request's session open it, through the [request model](request.md) or directly, as
[admission.md](../session_admission/admission.md) does.

## What the model holds

A session is bound to one user and one tenant alias, and is valid, expired or unknown: unknown when the session store
cannot answer for it. A request whose session record is gone carries no session; that is a request with none, not a
session in some state.

```alloy
module request/session
open request/tenancy

sig User {}

abstract sig SessionState {}
one sig Valid, Expired, Unknown extends SessionState {}

sig Session {
  user: one User,
  tenant: one TenantAlias,
  state: one SessionState
}
```

## Witness

A session in each state shows the declarations are satisfiable.

```alloy
run sessionInEachState { all s: SessionState | some state.s } for 3
```
