# Session admission rules

What an admitted request's handler runs with, which resources are designated public, and which requests are document
entries. The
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
  unauthenticated (the forbidden page, recovery content, the start of sign-in, the 401 for an application request), holds
  protected information.
- SPEC-TENANT-007: every public resource except assets and health checks takes a resolved tenant, so a request for one
  whose host names no tenant still ends as tenant not found.

### Named examples

Designated public:

| Resource                                            | Pipeline handler   | Why it is public                                               |
| --------------------------------------------------- | ------------------ | -------------------------------------------------------------- |
| Sign-in start                                       | Sign-in            | Sign-in must begin before a session exists                     |
| Sign-in callback                                    | Sign-in completion | Sign-in completes before a session exists                      |
| Sign-in error page and the sign-in unavailable page | Sign-in            | A failed sign-in is explained without a session                |
| Recovery content for an unauthenticated action      | Recovery           | It explains a missing or expired session                       |
| Logout and the signed-out page                      | Logout             | Signing out needs no valid session                             |
| Every test route                                    | Test routes        | Verification runs before sign-in                               |
| Content-hashed build output                         | Assets             | It is never tenant-specific and holds no protected information |
| Health checks                                       | Health checks      | Operators probe a deployment without a session                 |

Not designated, so protected:

| Resource                                         | Pipeline handler                              | Why it is protected                     |
| ------------------------------------------------ | --------------------------------------------- | --------------------------------------- |
| Any other framework request                      | Protected endpoints                           | Protected until designated individually |
| Browser and metadata assets, the image optimizer | Protected endpoints                           | Protected until a public page needs one |
| A new page, action or endpoint                   | Protected pages, actions, protected endpoints | Protected by default                    |

## Document entries and application requests

SPEC-SESSION-041 and 042: [responses.md](responses.md) checks what each kind of request gets back; these properties
say which kind a request to a protected resource is. The [glossary](../../../GLOSSARY.md#sessions) defines a
document entry, an action and an application request.

### Properties

- A request to a protected resource is a document entry when every one of these holds:
  - its method is GET or HEAD;
  - it is not an action;
  - it is not a request to the session status read, the activity report or logout;
  - Fetch Metadata marks it as a navigation, or it carries no Fetch Metadata.
- Every other request to a protected resource is an application request: an action when it is one, and otherwise
  another application request.
- A request to the session status read, the activity report or logout is never a document entry, whatever its method
  or Fetch Metadata, because those are coordination calls an open page makes and never pages a person enters.
- A GET or HEAD that is not an action and carries no Fetch Metadata counts as a navigation, because every fresh entry
  that reaches the server is a document entry, and a browser that sends no Fetch Metadata still makes fresh entries.
  The accepted cost is that in such a browser a background GET, such as a prefetch, can start a sign-in.
- The kind depends only on the request itself, never on its session or its tenant, so admission's outcome and the
  request's kind are decided apart.

### Named examples

| Request                                                          | Fetch Metadata   | Kind                      | Unauthenticated, it gets |
| ---------------------------------------------------------------- | ---------------- | ------------------------- | ------------------------ |
| GET of a protected page opened in a new tab                      | Navigation       | Document entry            | Start sign-in            |
| HEAD of a protected page                                         | Navigation       | Document entry            | Start sign-in            |
| GET of a protected page on refresh, in a browser that sends none | None             | Document entry            | Start sign-in            |
| GET prefetch of a protected page, in a browser that sends none   | None             | Document entry            | Start sign-in            |
| GET prefetch of a protected page                                 | Not a navigation | Other application request | HTTP 401                 |
| GET of a protected image the page loads                          | Not a navigation | Other application request | HTTP 401                 |
| GET of the session status read, opened in a new tab              | Navigation       | Other application request | HTTP 401                 |
| GET of the session status read, in a browser that sends none     | None             | Other application request | HTTP 401                 |
| Activity report                                                  | Not a navigation | Other application request | HTTP 401                 |
| Form submitted to an action without page scripts                 | Navigation       | Action                    | Recovery content         |
| Action a page script submits                                     | Not a navigation | Action                    | Recovery content         |
| GET that names an action                                         | Navigation       | Action                    | Recovery content         |
| POST of a protected page that is not an action                   | Navigation       | Other application request | HTTP 401                 |
