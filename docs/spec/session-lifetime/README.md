# Session lifetime

A session lives from its creation until it ends: its deadline passes on the shared clock, or it is logged out. Every
admitted request renews it. Every container of a deployment reads and writes sessions in one session store, so a
session behaves the same whichever container a request reaches, and the store's clock is the shared clock every
deadline is judged on. Terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md#sessions).

Actors: containers serving requests and logouts for the same session at the same time; the session store, which can
stop answering; the shared clock; and operators changing a tenant's idle timeout or warning lead.

[session-admission](../session-admission/README.md) decides each request's admission outcome from whether its session
is valid. This spec says what makes a session valid over time, and what admission does to it.

## Claim map

| ID               | Claim                                                                                                                                                                                                                          | Shape       | Serves                                        | Held by               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | --------------------------------------------- | --------------------- |
| SPEC-SESSION-011 | An ended session is never valid again                                                                                                                                                                                          | Actors      | PREETS-SESSION-008 AC4; 010 AC5; 011 AC4      | lifetime.md           |
| SPEC-SESSION-012 | No container ever admits a request under a session that had ended before admission renewed it                                                                                                                                  | Actors      | PREETS-SESSION-006 AC3; 008 AC4; 010 AC5      | lifetime.md           |
| SPEC-SESSION-013 | Every session creation and every renewal always sets the session's deadline to that moment on the shared clock plus the tenant's idle timeout at that moment, and its warning lead to the tenant's warning lead at that moment | Computation | PREETS-SESSION-008 AC2, AC3; 011 AC2; 006 AC3 | rules.md              |
| SPEC-SESSION-014 | A request that is not admitted never changes any session                                                                                                                                                                       | Computation | PREETS-SESSION-008 AC5; 011 AC4               | rules.md              |
| SPEC-SESSION-015 | A request or logout under one session never changes another session                                                                                                                                                            | Computation | PREETS-SESSION-010 AC6                        | rules.md              |
| SPEC-SESSION-016 | A logout never reports success while its session is still valid                                                                                                                                                                | Actors      | PREETS-SESSION-010 AC5                        | lifetime.md           |
| SPEC-SESSION-017 | No request is ever admitted while the session store cannot answer                                                                                                                                                              | Actors      | PREETS-SESSION-006 AC4                        | lifetime.md; rules.md |
| SPEC-SESSION-018 | A request to a protected resource whose session the session store cannot answer for always gets HTTP 500                                                                                                                       | Computation | PREETS-SESSION-006 AC4                        | rules.md              |
| SPEC-SESSION-019 | A tenant's idle timeout is always a whole number of minutes from 5 through 30                                                                                                                                                  | Computation | PREETS-SESSION-008 AC1                        | rules.md              |
| SPEC-SESSION-020 | A tenant's warning lead is always 0 or a whole number of minutes below its idle timeout                                                                                                                                        | Computation | PREETS-SESSION-011 AC1                        | rules.md              |

## Limits

- **Sampled and exhaustive.** lifetime.md is checked exhaustively by TLC within its bounds: two containers, two
  sessions of one tenant, idle timeouts of 1 or 2 ticks. Its header says why those bounds tell apart every race the
  claims name. The simulation and the witnesses are sampled.
- **Rules, not models.** SPEC-SESSION-013, 014, 015 and 018 to 020 hold for one request or one setting at a time; no
  ordering of actors can break them, so they are properties with named examples in rules.md, reviewed and not
  tool-checked. That renewal and admission are one conditional write is what lifetime.md checks.
- **Assumed, not modeled:** the shared clock is one clock, so skew between containers' clocks plays no part; a session
  belongs to one user and one tenant, and admission compares that tenant (session-admission); a request's idle timeout
  and warning lead are the tenant configuration tenant resolution gave it, which may lag an edit by up to one cache
  lifetime ([tenant-resolution](../tenant-resolution/README.md)).
- **Not modeled:** sign-in and fresh authentication (PREETS-SESSION-002, 003, 004, 013), for which creation stands as one
  step; requests that are exceptions to renewal, such as a heartbeat; what the browser counts as activity and how it
  tells the server (PREETS-SESSION-009 except that only admitted requests renew); everything in the browser's tabs,
  including the 2-second bounds, warnings, expiration display and resume (PREETS-SESSION-010 to 012); the session's
  contents beyond its deadline and warning lead; recovery once the session store answers again; and a session store
  that loses records.
