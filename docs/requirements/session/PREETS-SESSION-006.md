---
id: PREETS-SESSION-006
classifications:
  - Functional
---

# Consistent sessions across application instances and adjacent releases

## Description

A request in a user's session must be answered with all of the following, whichever container serves it, without
affinity to the container that established the session:

- the same user and tenant;
- the same deadline;
- the same renewal;
- the same logout;
- the same expiration.

A session and a sign-in in progress continue across a deployment or a rollback between adjacent releases. All of the
following hold:

- a session last written on one release, when it was established or renewed, is honored by an adjacent release;
- a callback that reaches an adjacent release of the one that began its sign-in transaction ends as it would on
  that release;
- no release honors a session, or completes a sign-in transaction, from unrecognized state, and none changes that
  state, except that a logout, or a callback that establishes a new session, ends the session the
  browser carried.

These rules bind every pair of adjacent releases, including the first release built to this contract and the release
before it. A session store that gives no answer, or a reply that is not a store answer at all, is a session store that
cannot answer, under AC4 and AC5, not unrecognized state. This contract does not require compatibility between releases further apart than adjacent ones.

Other requirements define the session contents needed by their behavior; this contract does not define a
general-purpose application-value representation or capacity policy.

## Rationale

Session correctness must survive request routing between instances. A deployment of the next release, or a rollback
to the previous one, must not sign users out or break a sign-in in progress.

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
- Decision: Maintainer decisions on 2026-12-13, answering the requirements review of this amendment
  ([#714](https://github.com/PathableAI-org/Pre-ETS/issues/714)): a release that does not recognize a session's or
  sign-in transaction's state treats a protected request as unauthenticated and denies the callback with a Login
  action, and leaves the state intact so that a later deployment can still honor it (AC8). The session store is shared
  by the deployments of adjacent releases running side by side. AC6 to AC8 bind the first release built to this
  contract and the release before it, with no transition exception. A logout, or a callback that establishes a new
  session, ends the session the browser carried even when the release does not recognize its state, so that a user
  who signed out is never signed in again by a later release. AC7 ties a cross-release callback to the outcome it
  would have on the release that began its sign-in transaction, so that it never completes where PREETS-SESSION-013
  or AC5 denies it. Unrecognized state is a record the session store returned that a release does not recognize as
  written by itself or by an adjacent release, including one it cannot parse; a store that gives no answer, or a reply
  that is not a store answer at all, stays under AC4 and AC5. AC6 follows the release that last wrote a session, by
  establishing or renewing it, so that an active user survives back-to-back deployments. Releases are adjacent in the
  order they are deployed to the same environment. The decisions are recorded in the pull request that delivers this amendment.

## Acceptance criteria

1. Any container serves a request in a session, not only the container that established the session, and answers it
   from the same session state as every other container.
2. A session established on one container is recognized with the same user and tenant state on another container.
3. An activity update or expiration enforced by one container is honored by another; requests need not return to the previous container.
4. While the session store cannot answer for a request's session, a request to a protected resource is
   answered with HTTP 500. It is not admitted, and a logout does not report success.
5. While the session store or the tenant's identity provider cannot answer for a sign-in callback, the
   callback is answered with HTTP 500 and offers to sign in again; it does not report a successful sign-in.
6. A session last written on one release, when it was established or renewed, is honored by an adjacent release with
   the same user and tenant, deadline, renewal, logout and expiration as on the release that last wrote it.
7. A callback that reaches an adjacent release of the one that began its sign-in transaction ends with the same
   outcome, established, denied or unavailable, as it would end with on that release.
8. When the session store returns unrecognized state for a request's session or for a callback's sign-in transaction,
   all of the following hold:
   - a request to a protected resource in that session is unauthenticated;
   - the callback is denied and offers a Login action;
   - a logout in that session, or a callback that establishes a new session for its browser, ends that session, and no
     release honors it afterwards;
   - otherwise, the release leaves that state as it found it.

## Open questions

None. Other requirements define required session contents and behavioral constraints; this contract adds no
general-purpose value or retention policy.

## Verification Plan

Multi-instance application evidence must establish shared session recognition and consistent authentication,
renewal, logout, expiration, and protected access without affinity. Establish a session through one independently
running application instance and use its identity through another; activity and expiration on one instance
must be honored by another, including concurrent renewal/expiration conditions governed by PREETS-SESSION-008.
With the session store made unable to answer while an instance keeps running, application evidence must show HTTP 500
for protected requests and for logout, and that no such request is admitted.
Two adjacent releases running side by side against one session store must show that a session established or last
renewed on each is
honored by the other, with the same renewal, logout and expiration, and that a callback for a sign-in transaction
begun on each ends on the other with the outcome it would have on the release that began it, whether established,
denied or unavailable. This
cross-release check is durable: its consumer is every later change to how sessions or sign-in transactions are stored.
A deployed-environment check of a real deployment and a real rollback, with synthetic test users of a synthetic
tenant, must also show sessions and sign-ins in progress
continuing. Application evidence must also show that a release presented with unrecognized state answers a protected request as unauthenticated, denies the callback with a Login action, ends that
session on a logout or on a callback that establishes a new session, after which no release honors it, and otherwise
leaves that state unchanged. Limit: the local check covers only the two releases and the unrecognized forms of state it runs.
Same-process or test-owned maps do not establish cross-instance consistency. Additional application-value
contents require their own requirements and evidence; no general-purpose serialization or capacity claim
is established here.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
