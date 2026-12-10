---
id: PREETS-SESSION-013
classifications:
  - Functional
---

# New session and fresh OIDC authentication without a valid application session

## Description

Every login without a valid application session must complete a fresh authentication event at the tenant’s
OIDC provider before establishing a new application session. This includes first-time visits, explicit
modal/Server Action recovery, and automatic protected-page entry through a new tab, refresh, or browser
back/forward navigation under PREETS-SESSION-004. Expired sessions remain unusable; valid application
sessions remain reusable without starting an independent login.

## Rationale

Existing SSO alone provides weak evidence that the authorized user returned to an unattended workstation.

## Sources

- Source: Maintainer-supplied discovery summary (2026-10-05), “Reauthentication after expiration.”
- Decision: Maintainer approval on 2026-10-05 ("mark these requirements as approved") accepts this requirement and its acceptance criteria. Open policy and design questions remain delivery gates.

- Decision: Maintainer direction on 2026-10-12 confirms that post-expiration fresh-entry authentication must
  also require fresh OIDC authentication. Starting OIDC automatically does not permit existing SSO alone to
  satisfy authentication. This scope clarification is subject to Git/PR approval; protocol and provider
  decisions remain open.

- Decision: Maintainer direction on 2026-10-17 requires a fresh provider authentication event for every
  login without a valid application session, including first-time visits and explicit recovery. Existing IdP
  SSO alone cannot establish a new application session. A valid application session remains reusable.
  Freshness enforcement does not depend on recognizing previous expiration after old records are removed;
  no expiration-recognition retention mechanism is required solely for that decision. Protocol semantics,
  clock tolerance, and provider/broker support remain B6 decisions. This refinement is subject to Git/PR approval.

- Decision: Maintainer direction on 2026-10-17 selects `max_age=0` and validation of signed-ID-token
  `auth_time` as the delivery protocol baseline, rejecting missing or stale freshness evidence. The
  authentication-time comparison, clock tolerance, provider/broker support, and unsupported-provider
  handling remain open. See the [session delivery plan](../../delivery/session-management.md#b6-protocol-baseline-2026-10-17).
  This decision does not establish implemented or verified provider behavior and awaits Git/PR approval.

- Decision: Maintainer direction on 2026-11-09 resolves the remaining B6 questions. Freshness is confirmed
  only when `auth_time` is no earlier than the consumed login transaction's start and no later than the
  callback time, each with one fixed 30-second tolerance. Missing or stale `auth_time` is an expected
  authentication denial. Providers or brokers that cannot supply that evidence are unsupported and fail
  closed, with no opt-out or `prompt=login` fallback. The configured issuer's `auth_time` is evaluated;
  broker chains need their own evidence. See the [session delivery plan](../../delivery/session-management.md#b6-freshness-comparison-and-provider-handling-2026-11-09).
  This decision establishes no implemented or verified provider behavior and awaits Git/PR approval.
- Decision: Maintainer direction on 2026-11-16 ([#444](https://github.com/PathableAI-org/Pre-ETS/issues/444))
  accepts the outstanding Microsoft scenarios as a limitation. Evidence stays provider-neutral, against the local
  Keycloak environment, until a real client is available for discovery of the Microsoft product, tenant, and any
  broker topology. Microsoft compatibility remains unverified and unclaimed. See the
  [shared session context](../context/session-management.md#provider-neutral-compatibility-evidence-2026-10-17).
- Decision: Maintainer direction on 2026-11-16 ([#453](https://github.com/PathableAI-org/Pre-ETS/issues/453))
  accepts a limitation of AC5 evidence: the local Keycloak's re-authentication step offers no cancel control, so
  it cannot report a cancellation from the credential step. Cancellation there is evidenced by leaving the step
  unanswered while single sign-on is held, and a provider-reported cancellation from that step only by emulation.
  No behavior changes.
- Decision: Maintainer direction on 2026-12-09, during review of the sign-in spec, adds AC6: sign-in only ever
  returns the browser to a page on the tenant's own site, never to an address supplied from outside, so sign-in cannot
  be used to send a user to another site. The same review adds AC7: a sign-in callback that reaches another browser or
  another tenant than the one its login transaction began under is refused without using up that transaction, so a
  replayed or misdirected callback never cancels or blocks the user's own sign-in.

## Acceptance criteria

1. Every login without a valid application session, including first-time visits, explicit recovery, and
   automatic protected-page entry, initiates tenant OIDC authentication;
   successful fresh authentication establishes a new application session bound to the authenticated user and tenant.
2. The old application session cannot be renewed or reused for protected access.
3. An existing IdP/SSO session alone cannot silently satisfy any login without a valid application session:
   the application requests fresh authentication and verifies protocol evidence that a fresh event occurred.
   This obligation applies even when no prior application session is known or its stored record is gone;
   recognizing previous expiration is not a prerequisite for enforcing freshness.
4. The IdP chooses the authentication mechanism; entering a password is not required by this contract.
5. Cancelled, failed, or unconfirmed fresh authentication leaves protected access unavailable.
6. Sign-in, whether it completes at the identity provider or finds a valid session to reuse, returns the browser only
   to a page on the resolved tenant's own site; any other requested destination is replaced by the tenant's home page.
7. A callback from another browser, or for another tenant, than the one a login transaction began under never
   consumes that transaction; the browser that started it can still complete the sign-in.

## Open questions

None for freshness. B6 is resolved by the 2026-11-09 decision above: `max_age=0`, signed-ID-token
`auth_time` bounded by the login transaction start and callback time with a fixed 30-second tolerance,
denial for missing or stale evidence, and fail-closed handling of unsupported providers or brokers. Do not
infer freshness from a new application session identifier.

## Verification Plan

OIDC contract/integration checks observe the selected `max_age=0` request and validate signed-ID-token
`auth_time` evidence, including stale/missing evidence and cancellation under the selected comparison and
30-second tolerance, with `auth_time` just inside and just outside each bound. Focused real-provider browser Gherkin with an existing SSO session demonstrates fresh authentication and new-session recovery; a mocked callback alone cannot establish provider behavior. Exercise both explicit recovery and automatic
post-expiration entry through new tabs, refresh, and browser history with existing provider SSO, including
removed old-session records. Also exercise a first-time application visit with an existing provider SSO
session and no prior application-session record: fresh authentication is required. Confirm that an existing
valid application session is reused without starting a new login. Establish fresh-event evidence, denial
for stale/missing evidence, and continued denial of the old session; a redirect alone is insufficient.

Provider behavior must be assessed using the common tenant-configured OIDC contract. The repository
Compose Keycloak environment supports current development/test evidence; Microsoft is a first-class
compatibility scenario with the same freshness and failure expectations. Keycloak results do not establish
Microsoft compatibility. Exercise existing SSO and any relevant broker chain against the actual integration;
record unexecuted provider scenarios as limitations rather than treating them as passing evidence.
With the local Keycloak, cancellation at the credential step is exercised by leaving the step unanswered; a
cancellation the provider reports from that step is emulated (accepted limitation, #453).

Evidence assumptions follow the shared session context. The freshness diagnostic in Observability is verified
manually or with temporary probes against real logs or exported telemetry for missing and stale `auth_time`
denials, confirming that no tokens or identity claims appear; durable tests do not assert log or telemetry
output. No other operational monitoring claim is introduced.

## Observability

The 2026-11-09 B6 decision establishes one operational obligation: when freshness confirmation denies a
login, operator diagnostics distinguish missing from stale `auth_time` evidence for the tenant without exposing
ID tokens, authorization codes, or identity claims. No other operational observability obligation is
established; further obligations require a separate requirements decision.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
