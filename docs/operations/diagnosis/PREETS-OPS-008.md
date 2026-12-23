---
id: PREETS-OPS-008
area: Diagnosis
serves:
  - PREETS-SESSION-006
---

# Tell a session store outage from an identity provider outage

## Description

When a request fails because a service it depends on did not answer, an operator can tell which service it was, the
session store or the tenant's identity provider, and which tenant the request was for. This covers each request to a
protected resource or logout whose session the session store cannot answer for, and each sign-in callback that ends
unavailable because one of the two services did not answer. The session store is the store that holds sign-in
transactions as well as sessions. An answer that cannot be read counts as no answer. A sign-in that the deployment
itself refused to continue is not one whose identity provider did not answer; [PREETS-OPS-014](PREETS-OPS-014.md) covers
it. The diagnostic never carries a session identifier, a sign-in transaction's one-time values, an authorization code,
an ID token or an identity claim, nor a digest derived from any of them.

## Rationale

A protected request or a logout depends only on the session store, but a sign-in callback depends on both the session
store and the tenant's identity provider, and the client gets the same HTTP 500 whichever of the two failed. The two
need different handling by operators. A session store outage affects every tenant and is fixed in Pre-ETS's own
infrastructure. An identity provider outage may affect one tenant and is taken up with whoever runs that provider. An
operator who cannot tell the two apart, or which tenant is affected, cannot say where to look or whom to call. The
diagnostic must not itself expose the session and sign-in values the failed request handled, whether as they are or as a
digest that links records to them.

## Sources

- Decision: Maintainer decisions on 2026-12-11, made while planning this expectation by interview. The maintainer
  accepted the requests covered, the two outcomes an operator tells apart with no finer split, the tenant, the rule
  that no diagnostic record carries session or sign-in values or a digest of one, and this verification plan.
- [PREETS-SESSION-006](../../requirements/session/PREETS-SESSION-006.md). Its AC4 answers a protected request that the shared session storage cannot answer for with
  HTTP 500 and keeps a logout from reporting success, and its AC5 answers a sign-in callback that the shared session
  storage or the tenant's identity provider cannot answer for with HTTP 500, so the client sees the same response for
  either cause.
- Decision: Maintainer decision on 2026-12-23, made while planning [PREETS-OPS-014](PREETS-OPS-014.md). A callback is
  covered only when it ends unavailable because one of the two services did not answer, so that a sign-in the
  deployment itself refused is not reported as an identity provider outage. This narrows the 2026-12-11 decision on the
  requests covered, which took in every callback that ends unavailable.

## Acceptance criteria

1. For each request to a protected resource or logout whose session the session store cannot answer for, and each
   sign-in callback that ends unavailable because the session store or the tenant's identity provider did not answer,
   an operator can tell the tenant and which one of the following caused it: the session store did not answer, or the
   tenant's identity provider did not answer.
2. No diagnostic record of such a request carries a session identifier, a sign-in transaction's one-time values, an
   authorization code, an ID token or an identity claim, or a digest derived from any of them.

## Verification Plan

Runtime telemetry check in the local verification mode, reading exported telemetry alone. Evidence covers a request to a
protected resource and a logout with the session store stopped, a sign-in callback with the session store stopped after
login start, and a sign-in callback with the identity provider stopped after login start. It shows that an operator can
tell from exported telemetry alone which service did not answer for each request and which tenant the request was for,
and that none of the request's session identifier, the sign-in transaction's one-time values, the authorization code,
the ID token, the identity claims, or a digest derived from any of them appears. The check is one-off, with its result
recorded in the pull request that delivers it. Limits: it shows the diagnostic leaves a local process, not that a
deployed environment's telemetry displays it; a session store that fails partway through a callback, such as at the
session write after the sign-in transaction was consumed, is not staged; an identity provider that times out is not
staged apart from one that refuses the connection; a session store that times out is not staged apart from one that
refuses the connection; an answer that cannot be read, from either service, is not staged, though it counts as no
answer; and it is not a durable test suite.
