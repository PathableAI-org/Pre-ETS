# Sign-in

A user without a valid session signs in through the identity provider of the tenant the request is for. Pre-ETS starts
a sign-in transaction, sends the browser to the identity provider asking for fresh authentication, and the callback
that brings the answer back establishes a session only when the answer proves a fresh authentication for that
transaction, in that tenant. A sign-in holds its tenant across the redirect: the session is bound to the tenant the
sign-in transaction began under, and the callback must reach that same tenant. Terms are in the root
[`GLOSSARY.md`](../../../GLOSSARY.md#sessions).

Actors: the browser that starts a sign-in transaction, and may replay or repeat its callback; containers serving
callbacks for the same sign-in transaction at the same time, some from another browser or tenant; the identity provider,
which may authenticate the user afresh, reuse single sign-on, cancel, fail or stop answering; the store that holds
sign-in transactions and sessions, which can stop answering or lose an answer; and the shared clock.

[session_admission](../session_admission/README.md) decides which requests a session lets in, and
[session_lifetime](../session_lifetime/README.md) how a session stays valid once established. This spec says how a
session comes to exist, what a logout answers when there is no valid session left to end or when it arrives after its
logout cutoff, and when the signed-out page tells the person they are signed out.

## Claim map

| ID               | Claim                                                                                                                                                                                                                                                                                              | Shape       | Serves                                        | Held by                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------- | --------------------------------------------------------------------------- |
| SPEC-SESSION-021 | No session is ever established unless its callback consumed a sign-in transaction and fresh authentication was confirmed for it                                                                                                                                                                    | Order       | PREETS-SESSION-013 AC1, AC3, AC5; 003 AC2     | [pipeline.md](../request/pipeline.md); callback.md                          |
| SPEC-SESSION-022 | Every sign-in transaction is started with the identity provider of the resolved tenant of the request that started it                                                                                                                                                                              | Computation | PREETS-SESSION-002 AC2, AC3; 004 AC1          | rules.md                                                                    |
| SPEC-SESSION-023 | Every sign-in transaction asks the identity provider for fresh authentication                                                                                                                                                                                                                      | Computation | PREETS-SESSION-013 AC3                        | rules.md                                                                    |
| SPEC-SESSION-024 | Fresh authentication is never confirmed unless the ID token names an authentication time no earlier than its sign-in transaction's start less 30 seconds and no later than the callback's moment on the shared clock plus 30 seconds                                                               | Computation | PREETS-SESSION-013 AC3, AC5                   | rules.md                                                                    |
| SPEC-SESSION-025 | A callback never establishes a session unless its resolved tenant is its sign-in transaction's tenant                                                                                                                                                                                              | Computation | PREETS-SESSION-002 AC2; 003 AC1               | callback.md                                                                 |
| SPEC-SESSION-026 | Every session a callback establishes is bound to the user its ID token names and to its sign-in transaction's tenant                                                                                                                                                                               | Computation | PREETS-SESSION-003 AC1                        | rules.md                                                                    |
| SPEC-SESSION-027 | No sign-in transaction ever leads to more than one session, whatever callbacks race for it                                                                                                                                                                                                         | Actors      | PREETS-SESSION-003 AC2; design                | transactions.md                                                             |
| SPEC-SESSION-028 | A callback never establishes a session from a sign-in transaction started in another browser                                                                                                                                                                                                       | Computation | PREETS-SESSION-013 AC5; design                | callback.md                                                                 |
| SPEC-SESSION-029 | Every callback ends in exactly one outcome: established, denied or unavailable                                                                                                                                                                                                                     | Computation | PREETS-SESSION-013 AC5; design                | callback.md                                                                 |
| SPEC-SESSION-030 | A denied callback always gets HTTP 401 with a Login action and never changes any session                                                                                                                                                                                                           | Computation | PREETS-SESSION-013 AC5; 003 AC2               | callback.md; [pipeline.md](../request/pipeline.md) through SPEC-SESSION-021 |
| SPEC-SESSION-031 | A callback that the session store or the identity provider did not answer always gets HTTP 500 with a Login action, and never changes any session unless the session store applied its write and lost the answer                                                                                   | Computation | PREETS-SESSION-006 AC5                        | callback.md                                                                 |
| SPEC-SESSION-032 | Sign-in only ever returns the browser to a path on its tenant's own origin                                                                                                                                                                                                                         | Computation | PREETS-SESSION-013 AC6                        | rules.md                                                                    |
| SPEC-SESSION-033 | Every session a callback establishes has a session identifier no session had before, never one the browser supplied                                                                                                                                                                                | Computation | PREETS-SESSION-013 AC2; design                | rules.md                                                                    |
| SPEC-SESSION-034 | A callback that establishes a session always ends the valid session of its tenant that its request carried                                                                                                                                                                                         | Computation | PREETS-SESSION-013 AC2; 010 AC6               | rules.md                                                                    |
| SPEC-SESSION-035 | A sign-in requested with a valid session of the request's resolved tenant never sends the user to the identity provider                                                                                                                                                                            | Computation | PREETS-SESSION-013 AC1; 010 AC2               | rules.md                                                                    |
| SPEC-SESSION-036 | A logout that carries no valid session of its own tenant always gets the signed-out page, unless the session store cannot answer                                                                                                                                                                   | Computation | PREETS-SESSION-001 AC2; 014 AC6               | rules.md                                                                    |
| SPEC-SESSION-038 | No session is ever established from a sign-in transaction whose lifetime passed before a callback consumed it                                                                                                                                                                                      | Actors      | PREETS-SESSION-013 AC5; design                | transactions.md                                                             |
| SPEC-SESSION-039 | Fresh authentication is never confirmed from an ID token that its sign-in transaction's identity provider did not sign, that names another tenant's registration, or whose one-time value is not its sign-in transaction's                                                                         | Computation | PREETS-SESSION-003 AC2; 013 AC3               | callback.md; rules.md for the checks                                        |
| SPEC-SESSION-040 | No callback ever consumes a sign-in transaction before it is matched to the browser and tenant the transaction began under                                                                                                                                                                         | Order       | PREETS-SESSION-013 AC7                        | [pipeline.md](../request/pipeline.md)                                       |
| SPEC-SESSION-043 | A sign-in start that is not a navigation never starts a sign-in transaction and never changes what the browser holds for sign-in or its session, and once its tenant resolves it gets HTTP 401                                                                                                     | Computation | PREETS-SESSION-013 AC7; design                | rules.md                                                                    |
| SPEC-SESSION-053 | The signed-out page never tells the person they are signed out when the request that shows it carries a valid session of its own tenant                                                                                                                                                            | Computation | PREETS-SESSION-014 AC6                        | rules.md                                                                    |
| SPEC-SESSION-056 | A logout that carries a session never gets the signed-out page unless the session store answered, and either it carries no valid session of its own tenant, or the logout was sent from a page that has no page's session and reached the session store at or after its logout cutoff              | Actors      | PREETS-SESSION-010 AC5; 006 AC4; 014 AC6, AC7 | [lifetime.md](../session_lifetime/lifetime.md); rules.md                    |
| SPEC-SESSION-057 | A logout that reaches the session store at or after its logout cutoff never changes any session                                                                                                                                                                                                    | Computation | PREETS-SESSION-014 AC7                        | rules.md                                                                    |
| SPEC-SESSION-058 | A logout that ended nothing, while the session it carries is still a valid session of its own tenant when the tab it was sent from ends, never leaves that tab on a view that says a session ended or that the person is signed out, when that tab's page's session is that session or it has none | Computation | PREETS-SESSION-014 AC6, AC9                   | rules.md                                                                    |
| SPEC-CONFIG-005  | Every sign-in transaction lasts the sign-in transaction lifetime the system configuration sets, or the default sign-in transaction lifetime when it sets none                                                                                                                                      | Computation | design, visible                               | [settings.md](settings.md); [system/start.md](../system/start.md)           |
| SPEC-CONFIG-007  | System configuration that sets a sign-in transaction lifetime that is not a positive duration, or that is longer than the default sign-in transaction lifetime, is never valid                                                                                                                     | Computation | design, visible                               | [settings.md](settings.md)                                                  |

A logout is a designated public resource, and what it answers is in [rules.md](rules.md#logout). SPEC-SESSION-056 is
checked in the session lifetime model, where logouts race with renewals and the shared clock.

## Retired claims

| Retired          | Replaced by      |
| ---------------- | ---------------- |
| SPEC-SESSION-037 | SPEC-SESSION-056 |

## Limits

- **Sampled and exhaustive.** callback.md is checked exhaustively by Alloy within its scope, and pipeline.md is a fixed
  table. transactions.md is checked exhaustively by TLC within its bounds: two containers, one sign-in transaction and
  lifetimes of 1 or 2 ticks; its header says why those bounds tell apart every race its claims name. The simulation and
  the witnesses are sampled.
- **Rules, not models.** SPEC-SESSION-022 to 024, 026, 032 to 036, 043, 053, 057 and 058 hold for one request at a time;
  they are properties with named examples in rules.md, reviewed and not tool-checked. So is SPEC-SESSION-056 for a
  logout that carries another session's coordination tag, which writes nothing and is answered from one read, so no
  interleaving can break it, and for a logout that reaches the session store at or after its logout cutoff, which
  lifetime.md leaves out. Which ID token checks SPEC-SESSION-039 names is listed in rules.md; callback.md checks that
  a failed one is denied.
- **Accepted:** a session write the store applied but whose answer was lost leaves an established session whose session
  identifier no browser holds, and ends the valid session the request carried, while the callback gets HTTP 500 and
  the user signs in again. The new session ends at its deadline. Every write between a server and a store can lose its
  answer, so this case can be made harmless but not removed.
- **Accepted:** the signed-out page judges the browser's session from the one request that shows it (SPEC-SESSION-053),
  and the answer for another session and the logout-incomplete answer from the read of the logout that gets them
  ([rules.md](rules.md#logout)), so a session that ends or begins between that request's read and the page appearing is
  not reflected in what the page says.
- **Accepted:** a background request that the browser marks as a navigation, or sends with no Fetch Metadata, still
  starts a sign-in transaction ([rules.md](rules.md#a-sign-in-start-that-is-not-a-navigation)).
- **Assumed, not modeled:** the identity provider's own clock may differ from the shared clock by no more than the
  30-second tolerance. The sign-in transaction lifetime is taken as given; its rules are in
  sign-in's [settings](settings.md#sign-in-transaction-lifetime).
- **Known gap, not designed:** an operator who changes a tenant's identity provider settings while a sign-in
  transaction of that tenant is in flight. Its callback is checked against the identity provider the transaction
  started with (SPEC-SESSION-039); whether the change should deny that callback is left open.
- **Not modeled:** which identity providers and brokers give fresh authentication evidence, beyond failing closed when
  one does not (PREETS-SESSION-002, 013 provider compatibility); the operator diagnostics that tell missing from stale
  authentication time apart (PREETS-OPS-002); ending the identity provider's single sign-on session at logout; a sign-in
  start that the browser marks as a navigation or sends with no Fetch Metadata racing a sign-in transaction in progress
  in the same browser; the browser side of sign-in, including history (PREETS-SESSION-004 AC2); the tabs of a session
  and the expiration modal (PREETS-SESSION-010, 012), which [tab coordination](../tab_coordination/README.md) specifies;
  the wording of the signed-out notice and the signed-out page beyond SPEC-SESSION-053 (PREETS-SESSION-014 AC2, AC6); a
  logout of a session whose record is unrecognized state (PREETS-SESSION-014 AC6, AC7; 006 AC8); and recovery content
  for an unauthenticated action, which [session_admission](../session_admission/README.md) specifies.
- **Not covered:** that Pre-ETS never collects a username or password and lets the identity provider choose how the user
  authenticates (PREETS-SESSION-002 AC3, 013 AC4): no resource here takes credentials, and the designated list in
  [session_admission/rules.md](../session_admission/rules.md) shows none; which settings a tenant configuration needs
  for its identity provider, and how their secrets resolve (PREETS-SESSION-002 AC1, PREETS-SECURITY-001), left for the
  tenant configuration's spec.
