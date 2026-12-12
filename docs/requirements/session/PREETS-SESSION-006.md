---
id: PREETS-SESSION-006
classifications:
  - Functional
---

# Consistent sessions across application instances

## Description

A request in a user's session must be answered with all of the following, whichever container serves it, without
affinity to the container that established the session:

- the same user and tenant;
- the same deadline;
- the same renewal;
- the same logout;
- the same expiration.

Other requirements define the session contents needed by their behavior; this contract does not define a
general-purpose application-value representation or capacity policy.

## Rationale

Session correctness must survive request routing between instances.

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

## Acceptance criteria

1. Any container serves a request in a session, not only the container that established the session, and answers it
   from the same session state as every other container.
2. A session established on one container is recognized with the same user and tenant state on another container.
3. An activity update or expiration enforced by one container is honored by another; requests need not return to the previous container.
4. While the session store cannot answer for a request's session, a request to a protected resource is
   answered with HTTP 500. It is not admitted, and a logout does not report success.
5. While the session store or the tenant's identity provider cannot answer for a sign-in callback, the
   callback is answered with HTTP 500 and offers to sign in again; it does not report a successful sign-in.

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
Same-process or test-owned maps do not establish cross-instance consistency. Additional application-value
contents require their own requirements and evidence; no general-purpose serialization or capacity claim
is established here.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
