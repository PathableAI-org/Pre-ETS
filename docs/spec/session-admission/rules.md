# Session admission rules

What an admitted request's handler runs with, and which resources are designated public. The
[pipeline](../pipeline.md) checks that every handler outside the designated list needs an admitted session
(SPEC-SESSION-001); this file names what each public handler stands for, so code and its tests can derive the list. Each claim's sentence is in the [claim map](README.md#claim-map).

## What an admitted request runs with

SPEC-SESSION-007: [admission.md](admission.md) checks that only a valid session is admitted; these properties say what
its handler then gets.

- An admitted request's handler runs as its session's user, and with the tenant tenant resolution gave the request.
- It never takes its tenant from the session, even though the two are equal for an admitted request, so that a
  session never stands in for tenant resolution (SPEC-SESSION-002).
- A refused request's handler never runs, so it gets no user and no tenant (SPEC-SESSION-001).

| Request's resolved tenant | Session                                  | Handler runs as              |
| ------------------------- | ---------------------------------------- | ---------------------------- |
| `springfield`             | Valid, user `u1`, tenant `springfield`   | `u1` in `springfield`        |
| `springfield`             | Valid, user `u1`, tenant `north-shore`   | Never runs (forbidden)       |
| `springfield`             | Expired, user `u1`, tenant `springfield` | Never runs (unauthenticated) |

## Designated public resources

### Properties

- SPEC-SESSION-001: a resource is public only when the first table below lists it. Adding a resource does not add it
  to that table, so it is protected until a change designates it.
- SPEC-SESSION-010: no public resource, and no response admission gives a request that ends forbidden or
  unauthenticated (the forbidden page, recovery content, the start of sign-in, the 401 for an endpoint), holds
  protected information.
- SPEC-TENANT-007: every public resource except assets and health checks takes a resolved tenant, so a request for one
  whose host names no tenant still ends as tenant not found.

### Named examples

Designated public:

| Resource                                            | Pipeline handler   | Why it is public                                                 |
| --------------------------------------------------- | ------------------ | ---------------------------------------------------------------- |
| Sign-in start                                       | Sign-in            | Sign-in must begin before a session exists                       |
| Sign-in callback                                    | Sign-in completion | Sign-in completes before a session exists                        |
| Sign-in error page and the sign-in unavailable page | Sign-in            | A failed sign-in is explained without a session                  |
| Recovery content for an unauthenticated action      | Recovery           | It explains a missing or expired session                         |
| Logout and the signed-out page                      | Logout             | Signing out needs no valid session, so it always ends signed out |
| Every test route                                    | Test routes        | Verification runs before sign-in                                 |
| Content-hashed build output                         | Assets             | It is never tenant-specific and holds no protected information   |
| Health checks                                       | Health checks      | Operators probe a deployment without a session                   |

Not designated, so protected:

| Resource                                         | Pipeline handler                              | Why it is protected                     |
| ------------------------------------------------ | --------------------------------------------- | --------------------------------------- |
| Any other framework request                      | Protected endpoints                           | Protected until designated individually |
| Browser and metadata assets, the image optimizer | Protected endpoints                           | Protected until a public page needs one |
| A new page, action or endpoint                   | Protected pages, actions, protected endpoints | Protected by default                    |
