# Session lifetime

A session lives from its creation until it ends: its deadline passes on the shared clock, or it is logged out. Every
admitted request renews it, unless the request is designated non-renewing: such a request, a heartbeat for example,
still needs a valid session to be admitted, but leaves the deadline where it is. Which requests are non-renewing is
left to the specs that introduce them. Every container of a deployment reads and
writes sessions in one session store, so a session behaves the same whichever container a request reaches, and the
store's clock is the shared clock every deadline is judged on. Terms are in the root
[`GLOSSARY.md`](../../../GLOSSARY.md#sessions).

Actors: containers serving requests and logouts for the same session at the same time; the session store, which can
stop answering or lose an answer; the shared clock; and operators changing a tenant's idle timeout or warning lead.

[session_admission](../session_admission/README.md) decides each request's admission outcome from whether its session
is valid and whether the session store can answer for it. This spec says what makes a session valid over time, and
what admission does to it.

## Claim map

| ID               | Claim                                                                                                                                                                 | Shape       | Serves                                            | Held by                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------- | ------------------------------------------------- |
| SPEC-SESSION-011 | An ended session is never valid again                                                                                                                                 | Actors      | PREETS-SESSION-008 AC4; 009 AC4; 010 AC5; 011 AC4 | lifetime.md                                       |
| SPEC-SESSION-012 | No container ever admits a renewing request under a session that had ended before admission renewed it                                                                | Actors      | PREETS-SESSION-006 AC3; 008 AC4; 010 AC5          | lifetime.md                                       |
| SPEC-SESSION-013 | Every creation and every renewal of a session always sets its deadline to that moment on the shared clock plus the idle timeout of the request's tenant configuration | Computation | PREETS-SESSION-008 AC2, AC3                       | rules.md                                          |
| SPEC-SESSION-014 | Every creation and every renewal of a session always sets its warning lead to the warning lead of the request's tenant configuration                                  | Computation | PREETS-SESSION-011 AC2                            | rules.md                                          |
| SPEC-SESSION-015 | A request that ends unauthenticated or forbidden never changes any session                                                                                            | Computation | PREETS-SESSION-008 AC4; 009 AC4; 011 AC4          | rules.md                                          |
| SPEC-SESSION-016 | A request or logout under one session never changes another session                                                                                                   | Computation | PREETS-SESSION-010 AC6                            | rules.md                                          |
| SPEC-SESSION-018 | No renewing request is ever admitted unless the session store answered the write that renewed its session                                                             | Actors      | PREETS-SESSION-006 AC3, AC4                       | lifetime.md                                       |
| SPEC-SESSION-019 | A request that ends session unavailable always gets HTTP 500, whatever resource it asks for                                                                           | Computation | PREETS-SESSION-006 AC4                            | [responses.md](../session_admission/responses.md) |
| SPEC-SESSION-020 | Whether a request ends session unavailable never depends on its resolved tenant or on the tenant its session names                                                    | Computation | PREETS-SESSION-006 AC4                            | [admission.md](../session_admission/admission.md) |

Session unavailable is the admission outcome of a request whose session the session store cannot answer for, in
[session_admission/admission.md](../session_admission/admission.md). A logout is a designated public resource, and what
it answers is in [sign-in](../sign_in/README.md); lifetime.md also checks SPEC-SESSION-037, from that spec's claim map,
since logouts race with renewals and the clock there.

## Limits

- **Sampled and exhaustive.** lifetime.md is checked exhaustively by TLC within its bounds: two containers, one session
  of one tenant, idle timeouts of 1 or 2 ticks. Its header says why those bounds tell apart every race its claims name.
  The simulation and the witnesses are sampled. responses.md is a fixed table, and its checks read every cell.
- **Rules, not models.** SPEC-SESSION-013 to 016 hold for one request at a time; they are properties with named
  examples in rules.md, reviewed and not tool-checked. A request refused at its write after a racing logout or expiry
  changes nothing because the write is conditional, and that is held by SPEC-SESSION-011's check, not 015's.
- **Accepted:** a renewal the session store applied but whose answer was lost leaves the session renewed while the
  request gets HTTP 500 (PREETS-SESSION-006 AC4).
- **Assumed, not modeled:** a callback that ends the session its request carried, under SPEC-SESSION-034 in
  [sign-in](../sign_in/README.md), ends it with the same conditional write as a logout, so lifetime.md's logout stands
  for it; the shared clock is one clock, so skew between containers' clocks plays no part; a session
  belongs to one user and one tenant, and admission compares that tenant (session_admission); every container uses the
  one session store, so a session established on one is found on another (PREETS-SESSION-006 AC1, AC2); a request's
  tenant configuration is the one tenant resolution gave it, which may lag an edit by up to one cache lifetime
  ([tenant-resolution](../tenant_resolution/README.md)).
- **Not modeled:** sign-in and fresh authentication, which [sign-in](../sign_in/README.md) specifies, for which creation
  stands here as one step; requests designated non-renewing, such as a heartbeat or background polling, so
  PREETS-SESSION-008 AC5 and 009 AC3 are not covered, and 008 AC4 and 006 AC4 are covered only for renewing requests,
  through SPEC-SESSION-012 and 018; what the browser counts as activity and how it tells the server (the rest of
  PREETS-SESSION-009); everything in the browser's tabs, including the 2-second bounds, warnings, expiration display and
  resume (PREETS-SESSION-010 to 012), of which [tab coordination](../tab_coordination/README.md) specifies how tabs
  agree on the session's state; a logout that carries another session's coordination tag, and a logout that reaches the
  session store at or after its logout cutoff, which the [sign-in rules](../sign_in/rules.md#logout) hold, so every
  logout here ends its session when it is valid; the session's contents beyond its deadline and warning lead; recovery
  once the session store answers again; and a session store that loses records.
- **Not covered:** which idle timeouts and warning leads a tenant configuration may hold, and their defaults
  (PREETS-SESSION-008 AC1, 011 AC1), left for the tenant configuration's spec.
