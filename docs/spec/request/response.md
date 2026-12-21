---
title: Response model
---

# Response: what a request can get back

This shared model declares the statuses and the responses that outcomes map to. Feature files that decide what a
request gets back open it, as [responses.md](../session_admission/responses.md) does.

## What the model holds

A response has one status. Serving the handler has its own status, and starting sign-in is a redirect, which is not a
401; recovery content and the plain unauthorized response share HTTP 401, and the forbidden page is HTTP 403. Every
signature is `one`, so each response is a single instance.

```alloy
module request/response

abstract sig Status {}
one sig HandlerStatus, Http401, Http403, Http500, Redirect extends Status {}

abstract sig Response { status: one Status }
one sig Served extends Response {} { status = HandlerStatus }
one sig ForbiddenPage extends Response {} { status = Http403 }
one sig RecoveryContent extends Response {} { status = Http401 }
one sig StartSignIn extends Response {} { status = Redirect }
one sig Unauthorized extends Response {} { status = Http401 }
one sig InternalError extends Response {} { status = Http500 }
```

## Witness

Every status is some response's status, so the appended facts are satisfiable.

```alloy
run everyStatusGiven { Response.status = Status }
```
