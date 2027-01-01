---
id: PREETS-OPS-002
area: Diagnosis
serves:
  - PREETS-SESSION-013
---

# Tell missing from stale authentication-time evidence

## Description

When freshness confirmation denies a login, an operator can tell, for the tenant, whether the denial was for missing
or for stale authentication-time evidence from the tenant's identity provider, without the diagnostic exposing ID
tokens, authorization codes or identity claims.

## Rationale

The user sees the same denial either way. For the operator the two differ: a provider or broker that omits
authentication-time evidence does not supply it at all, while one that returns stale evidence did not perform the fresh
authentication the application asked for. Either makes the provider unsupported for its tenant, which then fails
closed, and an operator who cannot tell the two apart cannot say what to change. The diagnostic must not itself expose
the tokens or identity data the denial was about.

## Acceptance criteria

1. For every login that freshness confirmation denies, an operator can tell the tenant and which one of the following
   caused the denial: missing authentication-time evidence, or stale authentication-time evidence.
2. No diagnostic record of such a denial exposes an ID token, an authorization code or an identity claim.
