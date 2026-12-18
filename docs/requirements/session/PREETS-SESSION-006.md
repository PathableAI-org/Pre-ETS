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
  state, except that a logout, other than one PREETS-SESSION-014 AC7 says ends nothing, or a callback that establishes
  a new session, ends the session the browser carried.

These rules bind every pair of adjacent releases, including the first release built to AC6 to AC8 and the release before
it. Between containers of adjacent releases, AC6 to AC8 apply in place of the first paragraph and AC1 to AC3. A session
store that gives no answer, or that returns a reply that is not a store answer at all, cannot answer under AC4 and AC5;
a record it returns that is unrecognized state falls under AC8. A release that does not accept a form an adjacent
release writes breaks AC6 or AC7. This contract does not require compatibility between releases further apart than
adjacent ones. A deployment of a release that is not adjacent to the release it replaces, which can only be an older
release other than the one it replaced, need not keep sessions or sign-ins in progress and may sign users out, and a
session or sign-in transaction last written on a release that is not adjacent to the release reading it need not be
honored; every other rule of this contract still holds. AC4 and AC5 do not set how a request is answered once the
session store can answer again.

Other requirements define the session contents needed by their behavior; this contract does not define a
general-purpose application-value representation or capacity policy.

Connection-loss behavior is outside this contract.

## Rationale

Session correctness must survive request routing between instances. A deployment of the next release, or a rollback
to the previous one, must not sign users out or break a sign-in in progress. A session written for a callback whose answer
was lost can never be used, because no browser holds its identifier, and it expires at its idle deadline.

## Acceptance criteria

1. Any container running the same release serves a request in a session, not only the container that established the
   session, and answers it from the same session state as every other container running that release.
2. A session established on one container is recognized with the same user and tenant state on another container
   running the same release.
3. An activity update or expiration enforced by one container is honored by another running the same release; requests
   need not return to the previous container.
4. While the session store cannot answer for a request's session, a request to a protected resource is
   answered with HTTP 500. It is not admitted, and a logout does not report success. When the session store applied
   the session's renewal but its answer was lost, that renewal may still stand.
5. While the session store or the tenant's identity provider cannot answer for a sign-in callback, the
   callback is answered with HTTP 500 and offers to sign in again; it does not report a successful sign-in. When the
   session store applied the new session's write but its answer was lost, the browser receives no new session from
   that callback, and the valid session the browser carried for that tenant has ended, so the user signs in again.
6. A session last written on one release, when it was established or renewed, is honored by an adjacent release with
   the same user and tenant, deadline and warning lead, under the adjacent release's own rules for renewal, logout and
   expiration, applied as they would be to a session it wrote itself. The carried deadline stands until a renewal moves
   it, unless those rules end the session sooner. An ended session, on any release, is honored by no release
   afterwards.
7. A callback that reaches an adjacent release of the one that began its sign-in transaction is judged by the release
   it reaches, from the transaction's state, as if that release had begun the transaction.
8. When the session store returns unrecognized state for a request's session, all of the following hold:
   - a request to a protected resource in that session is unauthenticated, answered as for a missing session record;
   - a logout in that session, unless PREETS-SESSION-014 AC7 says it ends nothing, or a callback that establishes a
     new session for its browser, ends that session, and no release honors it afterwards;
   - otherwise, the release leaves that state as it found it.

   When the session store returns unrecognized state for a callback's sign-in transaction, the callback is denied and
   offers a Login action, and the release leaves that state as it found it.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

- The boundary between a reply that is not a store answer at all (AC4 and AC5) and a record in a form the release does
  not accept (AC8) has no glossary term; whether to name one is open.
- What counts as one environment for adjacency, such as whether staging and production are separate environments.
- Whether the session store shared by the deployments of adjacent releases is an approved design constraint, or only
  the background to the glossary definition.
- Whether a logout, or a callback that establishes a new session, ends an unrecognized record that a browser presents
  on one tenant's origin but that belongs to another tenant's session (PREETS-SESSION-005 AC2, PREETS-SESSION-010 AC6).
- Whether a denied callback for a sign-in transaction whose state is unrecognized must stop that transaction from ever
  completing, since AC8 leaves it as found and a later release that accepts its form could complete a replay.
- [PREETS-OPS-008](../../operations/diagnosis/PREETS-OPS-008.md) counts a store answer that cannot be read as no
  answer, while AC8 and the glossary count a record the release cannot parse as unrecognized state; aligning them is
  [#771](https://github.com/PathableAI-org/Pre-ETS/issues/771).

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
parse, answers a protected request in that session as unauthenticated, ends that session on a logout that PREETS-SESSION-014 AC7 lets end it or on a callback
that establishes a new session, after which no release honors it, denies a callback whose sign-in transaction it does
not recognize with a Login action, and otherwise leaves that state unchanged. Limits: the two-release check covers
only the two releases it runs, in one environment, and the unrecognized forms of state it presents; AC8 evidence on a
rollback to the release before the first release built to AC6 to AC8 may fail, a gap accepted by maintainer decision,
because that release predates AC8.
Same-process or test-owned maps do not establish cross-instance consistency. Additional application-value
contents require their own requirements and evidence; no general-purpose serialization or capacity claim
is established here.

Application evidence must establish real OIDC redirects, callbacks, session creation, tenant binding, and recovery.
Controlled authentication seams may support other outcomes only with independently established authentication behavior
and documented assumptions. Fabricated store records do not establish login. Browser observations are needed for user
experience; finite application observations do not establish every environment.

Compatibility evidence is provider-neutral, against the repository's Compose Keycloak service and its tracked realm,
which are the current development and test environment. Passing local Keycloak scenarios does not establish Microsoft
behavior or universal OIDC-provider compatibility. Microsoft compatibility is not claimed without a real Microsoft
execution; this limitation is accepted by maintainer decision until a real client is available for discovery of the
Microsoft product, tenant and any broker topology. A broker chain needs its own freshness evidence before compatibility
is claimed.
