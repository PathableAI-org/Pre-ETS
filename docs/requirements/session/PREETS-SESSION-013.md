---
id: PREETS-SESSION-013
classifications:
  - Functional
---

# New session and fresh OIDC authentication without a valid application session

## Description

Every sign-in without a valid application session must complete fresh authentication at the tenant's identity
provider before establishing a new application session. This includes first-time visits, explicit modal/Server Action
recovery, and a fresh entry under PREETS-SESSION-004. An expired session must not be used for protected access. A
valid application session may be reused without starting an independent sign-in. Fresh authentication may be
confirmed only if its authentication time is bounded by the sign-in transaction's start and its callback, each widened
by the freshness tolerance. A callback with missing or stale evidence must be denied. A tenant whose identity
provider, or a broker in front of it, does not supply that evidence must be considered unsupported. Sign-in for an
unsupported tenant must fail closed. Whether a broker requires fresh authentication upstream is deployment
configuration, outside this contract.

- The freshness tolerance must be 30 seconds.

Connection-loss behavior is outside this contract.

## Rationale

Existing SSO alone provides weak evidence that the authorized user returned to an unattended workstation.

A weaker request to authenticate again, a redirect or a new session identifier is not evidence that fresh authentication occurred,
so none of them can stand in for it, and a provider that cannot supply the evidence is unsupported rather than
trusted. Freshness does not depend on recognizing a previous expiration, so no record of past expirations needs to be
kept for it. Sign-in returns only to the tenant's own site so that it cannot be used to send a user to another site.
A callback from another browser or tenant leaves its sign-in transaction unconsumed so that a replayed or misdirected
callback never cancels or blocks the user's own sign-in.

## Sources

- [OpenID Connect Core 1.0, Authentication Request](https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest),
  for `max_age`.
- [OpenID Connect Core 1.0, ID Token Validation](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation),
  for `auth_time`.

## Acceptance criteria

1. Every sign-in without a valid application session, including first-time visits, explicit recovery, and
   automatic protected-page entry, initiates tenant OIDC authentication;
   successful fresh authentication establishes a new application session bound to the authenticated user and tenant.
2. The old application session is not renewed or reused for protected access.
3. A single sign-on session the identity provider already holds does not silently satisfy, alone, any sign-in
   without a valid application session: the application requests fresh authentication and confirms from the identity
   provider's evidence that fresh authentication occurred, as AC8 sets.
   This obligation applies even when no prior application session is known or its stored record is gone;
   recognizing previous expiration is not a prerequisite for enforcing freshness.
4. The identity provider chooses the authentication mechanism; entering a password is not required by this contract.
5. Cancelled, failed, or unconfirmed fresh authentication leaves protected access unavailable.
6. Sign-in, whether it completes at the identity provider or finds a valid session to reuse, returns the browser only
   to a page on the resolved tenant's own site; any other requested destination is replaced by the tenant's home page.
7. A callback from another browser, or for another tenant, than the one a sign-in transaction began under never
   consumes that transaction; the browser that started it can still complete the sign-in.
8. Fresh authentication is confirmed only if the authentication time the tenant's identity provider names for the
   sign-in transaction is no earlier than that transaction's start less the freshness tolerance and no later than the
   moment of its callback plus the freshness tolerance.
9. A callback matched to its sign-in transaction's browser and tenant (AC7) whose evidence names no authentication time, or one outside the bounds of AC8, is an expected
   authentication denial, like a cancellation or a provider error: it consumes its sign-in transaction, establishes no
   session, leaves protected access unavailable, and the user may start sign-in again. An identity provider or network
   that cannot be reached is not this denial.
10. A tenant whose identity provider, or a broker in front of it, does not supply evidence of fresh authentication
    under AC8 is unsupported, and sign-in for that tenant fails closed. No tenant opt-out, weaker request for
    fresh authentication, or capability the identity provider advertises substitutes for confirming fresh authentication
    on each callback. The authentication time evaluated is the one issued by the identity provider the tenant
    configuration names.

## Design constraints

The maintainer approved this protocol mechanism as a durable constraint of this contract: every sign-in transaction
requests `max_age=0`; fresh authentication is confirmed from the validated, signed ID token's `auth_time`; a
`prompt=login` request, a redirect or a new session identifier alone is not evidence of fresh authentication, and a
`prompt=login` fallback is not offered for a provider that does not supply `auth_time`.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

## Verification Plan

OIDC contract/integration checks observe the request for fresh authentication that the design constraints name and
the confirmation of fresh authentication from the ID token's authentication time, including stale and missing
evidence and cancellation under AC8's bounds and the freshness tolerance, with an authentication time just inside and
just outside each bound. They also establish that a tenant whose identity provider omits the authentication time or
returns a stale one has its sign-in denied, with no fallback (AC10). Focused real-provider browser Gherkin with an existing SSO session demonstrates fresh authentication and new-session recovery; a mocked callback alone cannot establish provider behavior. Exercise both explicit recovery and automatic
post-expiration entry through new tabs, refresh, and browser history with existing provider SSO, including
removed old-session records. Also exercise a first-time application visit with an existing provider SSO
session and no prior application-session record: fresh authentication is required. Confirm that an existing
valid application session is reused without starting a new sign-in. Establish fresh-event evidence, denial
for stale/missing evidence, and continued denial of the old session; a redirect or a new session identifier alone is
insufficient.

Provider behavior must be assessed using the common tenant-configured OIDC contract. The repository
Compose Keycloak environment supports current development/test evidence; Microsoft is a first-class
compatibility scenario with the same freshness and failure expectations. Exercise existing SSO and any relevant broker chain against the actual integration;
record unexecuted provider scenarios as limitations rather than treating them as passing evidence.
With the local Keycloak, cancellation at the credential step is exercised by leaving the step unanswered while the identity provider holds a
single sign-on session; a
cancellation the provider reports from that step is emulated, because the local Keycloak's re-authentication step
offers no cancel control; this limitation is accepted by maintainer decision.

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
