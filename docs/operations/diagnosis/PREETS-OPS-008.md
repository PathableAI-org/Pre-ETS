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

## Acceptance criteria

1. For each request to a protected resource or logout whose session the session store cannot answer for, and each
   sign-in callback that ends unavailable because the session store or the tenant's identity provider did not answer,
   an operator can tell the tenant and which one of the following caused it: the session store did not answer, or the
   tenant's identity provider did not answer.
2. No diagnostic record of such a request carries a session identifier, a sign-in transaction's one-time values, an
   authorization code, an ID token or an identity claim, or a digest derived from any of them.
