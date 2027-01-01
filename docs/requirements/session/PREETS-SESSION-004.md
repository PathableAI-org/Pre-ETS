---
id: PREETS-SESSION-004
classifications:
  - Functional
---

# Automatic sign-in on fresh protected-page entry

## Description

A request for a protected page that carries no application session must automatically start the resolved tenant's
OIDC authentication flow. A fresh entry without a valid session must start that flow directly, including if the
previous session expired. An entry to a protected page must be considered a fresh entry if it is through any of the
following:

- a new tab;
- an existing-tab refresh;
- browser back/forward navigation.

A tab opened while a valid session exists must join that session under PREETS-SESSION-010.

Connection-loss behavior is outside this contract.

## Rationale

First access should not require finding a separate sign-in control.

## Acceptance criteria

1. A protected page request without an application session initiates the resolved tenant’s OIDC flow automatically.
   New-tab entry, existing-tab refresh, and browser back/forward navigation to a protected page with an
   expired session also start tenant OIDC directly rather than redirecting to the session-expired page.
   Every such entry without a valid application session, including a first-time visit, requires fresh
   authentication confirmed under PREETS-SESSION-013; a single sign-on session the identity provider already holds
   does not satisfy it alone. This does not depend on retaining or recognizing a previous expired session.
   Browser history does not restore usable protected content under an expired session.
2. Fresh entry does not replace the browser expiration modal required by PREETS-SESSION-012, the signed-out notice
   or the logout-incomplete notice required by PREETS-SESSION-014, or the expired- or missing-session Server Action recovery content required by
   PREETS-SESSION-007.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.
