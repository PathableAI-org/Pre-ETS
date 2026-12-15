---
id: PREETS-SESSION-006
classifications:
  - Functional
---

# Consistent sessions across application instances and adjacent releases

## Description

A request in a user's session must be answered with all of the following, whichever container running the same release
serves it, without affinity to the container that established the session:

- the same user and tenant;
- the same deadline;
- the same renewal;
- the same logout;
- the same expiration.

A session and a sign-in in progress continue across a deployment or a rollback between adjacent releases. All of the
following hold:

- a session last written on one release, when it was established or renewed, is honored by an adjacent release
  under the adjacent release's own rules, applied as they would be to a session it wrote itself;
- a callback that reaches an adjacent release of the one that began its sign-in transaction is judged by the release
  it reaches, as if that release had begun the transaction;
- no release honors a session, or completes a sign-in transaction, from unrecognized state, and none changes that
  state, except that a logout, or a callback that establishes a new session, ends the session the browser carried.

These rules bind every pair of adjacent releases, including the first release built to AC6 to AC8 and the release before
it. Between containers of adjacent releases, AC6 to AC8 apply in place of the first paragraph and AC1 to AC3. A session
store that gives no answer, or that returns a reply that is not a store answer at all, cannot answer under AC4 and AC5;
a record it returns that is unrecognized state falls under AC8. A release that does not accept a form an adjacent
release writes breaks AC6 or AC7. This contract does not require compatibility between releases further apart than
adjacent ones. A deployment of a release that is not adjacent to the release it replaces, which can only be an older
release other than the one it replaced, need not keep sessions or sign-ins in progress and may sign users out, and a
session or sign-in transaction last written on a release that is not adjacent to the release reading it need not be
honored; every other rule of this contract still holds.

Other requirements define the session contents needed by their behavior; this contract does not define a
general-purpose application-value representation or capacity policy.

## Rationale

Session correctness must survive request routing between instances. A deployment of the next release, or a rollback
to the previous one, must not sign users out or break a sign-in in progress. A session written for a callback whose answer
was lost can never be used, because no browser holds its identifier.

## Sources

- Source: Maintainer-supplied discovery summary (2026-10-05), “Session storage and horizontal scaling.”
- Source clarification: Maintainer direction on 2026-10-05 authorizes cross-instance application-value retrieval, addressing the [Copilot review comment](https://github.com/PathableAI-org/Pre-ETS/pull/112#discussion_r4184264204).
- Decision: Maintainer direction on 2026-10-12 narrows this contract to distributed session storage. Later
  requirements will define additional session contents; value representation and capacity do not belong in
  this contract. This supersedes the earlier arbitrary application-value obligation while retaining
  cross-instance identity, activity, and expiration guarantees.
- Decision: Maintainer direction on 2026-12-09, while specifying session lifetime, adds AC4: a request whose session
  state the shared storage cannot answer for fails closed and is answered as an internal error (HTTP 500). It is never
  admitted, and a logout never reports success. A renewal the storage applied but whose answer was lost may still have
  renewed the session; the maintainer accepts that. Recovery once the storage answers again is not part of this
  decision.

- Decision: Maintainer direction on 2026-12-09, during review of the sign-in spec, adds AC5: a sign-in callback that
  the shared storage or the identity provider cannot answer is answered with HTTP 500 and a way to sign in again. A
  session write the storage applied but whose answer was lost is accepted: the new session is unreachable, because no
  browser holds its identifier, and expires at its idle deadline, while the valid session the browser carried for
  that tenant has ended, so the user signs in again.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#702](https://github.com/PathableAI-org/Pre-ETS/pull/702),
  replaces the prescribed distributed transient session storage in the Description and AC1 with the outcome a user
  relies on: the session behaves the same whichever instance serves a request. The storage mechanism is engineering
  design, and no operations expectation is added. This changes no obligation of AC2 to AC5.

- Decision: Maintainer decisions on 2026-12-12, from the grilling of the operations expectations spec
  ([#743](https://github.com/PathableAI-org/Pre-ETS/issues/743)), add AC6 to AC8 and the adjacent release term: a
  session established on one release is honored by an adjacent release, a sign-in begun on one release completes when
  its callback reaches an adjacent release, and neither is ever accepted from state a release does not recognize.
  Compatibility between releases further apart than adjacent ones is not required. The Verification Plan runs two
  adjacent releases side by side against one session store, and also requires a deployed-environment check of a real
  deployment and rollback. The cross-release check is durable, because a regression signs everyone out on the next
  deployment and shows only then.
- Decision: Maintainer decisions on 2026-12-13, answering the reviews of this amendment for
  [#714](https://github.com/PathableAI-org/Pre-ETS/issues/714):
  - A release that meets unrecognized state treats a protected request as unauthenticated and denies the callback with
    a Login action. Otherwise it leaves the state as it found it, so that a later deployment can still honor it.
  - A logout, or a callback that establishes a new session, still ends the session the browser carried, so that a user
    who signed out is never signed in again by a later release.
  - Unrecognized state is a matter of a record's form, not of which release wrote it, and includes a record the release
    cannot parse. A store that gives no answer, or a reply that is not a store answer at all, stays under AC4 and AC5.
    Aligning PREETS-OPS-008, which counts an answer that cannot be read as no answer, is
    [#771](https://github.com/PathableAI-org/Pre-ETS/issues/771).
  - An adjacent release carries a session's or sign-in transaction's state and applies its own rules for renewal,
    logout, expiration and callbacks, so that a change to those rules, including a security fix, never waits a release.
  - AC6 follows the release that last wrote a session, by establishing or renewing it, so that an active user survives
    back-to-back deployments.
  - Two releases are adjacent in an environment when the newer one was deployed there to replace the older one, and
    the session store is shared by the deployments of adjacent releases, side by side or one after the other.
  - AC6 to AC8 bind the first release built to them and the release before it, with no transition exception.
    The release before it may not meet AC8, so AC8 evidence on a rollback to it is an accepted gap.
  - The first paragraph and AC1 to AC3 now cover containers running the same release; between adjacent releases AC6 to
    AC8 apply instead.
  - A rollback replaces a release with the release it had itself replaced. A forward deployment that skips releases
    makes the two releases adjacent, so a rollback from it must keep the newer release's sessions.
  - A carried deadline stands unless the adjacent release's own rules end the session sooner. Those rules apply to a
    carried session as they would to a session the adjacent release wrote itself, so a rule that ends sessions only
    because another release wrote them breaks AC6.
  - A protected request in a session with unrecognized state is answered as for a missing session record.
  - An ended session, on any release, is honored by no release afterwards. Unrecognized state is the form a release
    does not accept, including one it cannot parse; a release must accept every form an adjacent release writes.
  - A logout, or a callback that establishes a new session, ends an unrecognized session even though the release cannot
    read its tenant. The browser presents that session's identifier on one tenant's origin, so the session ended is the
    one presented for that tenant. The decision assumes the record belongs to that tenant; whether it is ended when
    it is another tenant's session is an open question.

## Acceptance criteria

1. Any container running the same release serves a request in a session, not only the container that established the
   session, and answers it from the same session state as every other container running that release.
2. A session established on one container is recognized with the same user and tenant state on another container
   running the same release.
3. An activity update or expiration enforced by one container is honored by another running the same release; requests
   need not return to the previous container.
4. While the session store cannot answer for a request's session, a request to a protected resource is
   answered with HTTP 500. It is not admitted, and a logout does not report success. When the session store applied
   the session's new deadline but its answer was lost, that deadline may still stand.
5. While the session store or the tenant's identity provider cannot answer for a sign-in callback, the
   callback is answered with HTTP 500 and offers to sign in again; it does not report a successful sign-in. When the
   session store applied the new session's write but its answer was lost, the browser receives no new session from
   that callback, the session written for it expires at its idle deadline, and the valid session the browser carried
   for that tenant has ended, so the user signs in again.
6. A session last written on one release, when it was established or renewed, is honored by an adjacent release with
   the same user and tenant, deadline and warning lead, under the adjacent release's own rules for renewal, logout and
   expiration, applied as they would be to a session it wrote itself. The carried deadline stands until a renewal moves
   it, unless those rules end the session sooner. An ended session, on any release, is honored by no release
   afterwards.
7. A callback that reaches an adjacent release of the one that began its sign-in transaction is judged by the release
   it reaches, from the transaction's state, as if that release had begun the transaction.
8. When the session store returns unrecognized state for a request's session, all of the following hold:
   - a request to a protected resource in that session is unauthenticated, answered as for a missing session record;
   - a logout in that session, or a callback that establishes a new session for its browser, ends that session, and no
     release honors it afterwards;
   - otherwise, the release leaves that state as it found it.

   When the session store returns unrecognized state for a callback's sign-in transaction, the callback is denied and
   offers a Login action, and the release leaves that state as it found it.

## Open questions

- The boundary between a reply that is not a store answer at all (AC4 and AC5) and a record in a form the release does
  not accept (AC8) has no glossary term; whether to name one is open.
- What counts as one environment for adjacency, such as whether staging and production are separate environments.
- Whether the session store shared by the deployments of adjacent releases is an approved design constraint, or only
  the background to the glossary definition.
- Whether a logout, or a callback that establishes a new session, ends an unrecognized record that a browser presents
  on one tenant's origin but that belongs to another tenant's session (PREETS-SESSION-005 AC2, PREETS-SESSION-010 AC6).
- Whether a denied callback for a sign-in transaction whose state is unrecognized must stop that transaction from ever
  completing, since AC8 leaves it as found and a later release that accepts its form could complete a replay.

## Verification Plan

Multi-instance application evidence must establish shared session recognition and consistent authentication,
renewal, logout, expiration, and protected access without affinity. Establish a session through one independently
running application instance and use its identity through another; activity and expiration on one instance
must be honored by another, including concurrent renewal/expiration conditions governed by PREETS-SESSION-008.
With the session store made unable to answer while an instance keeps running, application evidence must show HTTP 500
for protected requests and for logout, and that no such request is admitted. With the session store, and separately the
tenant's identity provider, made unable to answer for a sign-in callback, it must show HTTP 500 with a way to sign in
again and no successful sign-in. This evidence does not produce a store that applied a renewal or a new session's
write but whose answer was lost; the outcomes AC4 and AC5 state for that case are not established by it.
Two adjacent releases, the release deployed in an environment and the release to be deployed after it, running against
one session store, must show that a session established or last renewed on each is honored by the other with the same
user, tenant, deadline and warning lead, and that a callback for a sign-in transaction begun on each is judged on the
other as if the other had begun it. It must also show that renewal, logout and expiration of a carried session
follow the rules of the release that honors it, and that a session ended on either release is honored by neither
afterwards. This two-release check is durable: its consumer is every later
change to how sessions or sign-in transactions are stored. A deployed-environment check of a real deployment and a
real rollback, with synthetic test users of a synthetic tenant, must also show sessions and sign-ins in progress
continuing.
Application evidence must also show that a release presented with unrecognized state, including a record it cannot
parse, answers a protected request in that session as unauthenticated, ends that session on a logout or on a callback
that establishes a new session, after which no release honors it, denies a callback whose sign-in transaction it does
not recognize with a Login action, and otherwise leaves that state unchanged. Limits: the two-release check covers
only the two releases it runs, in one environment, and the unrecognized forms of state it presents; AC8 evidence on a
rollback to the release before the first release built to AC6 to AC8 may fail, an accepted gap (decision 2026-12-13).
Same-process or test-owned maps do not establish cross-instance consistency. Additional application-value
contents require their own requirements and evidence; no general-purpose serialization or capacity claim
is established here.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
