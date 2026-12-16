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

None.

## Verification Plan

Actual HTTP redirect evidence and browser Gherkin establish tenant-specific automatic sign-in for missing
sessions and fresh entry after expiration through new tabs, existing-tab refresh, and browser back/forward
navigation, including when the old stored record has been removed. Browser-history evidence must establish
that an expired session cannot regain protected use through restored page state.
A new tab with a still-valid session must join it under PREETS-SESSION-010 rather than start independent sign-in.
Separate running-tab and Server Action evidence must establish the explicit recovery paths without treating
all requests as fresh entry. Real-provider evidence with an existing SSO session must establish fresh
authentication for both first-time entry and expired fresh entry, including absent/removed old records,
and denial for stale or unconfirmed freshness under PREETS-SESSION-013.
Automatic redirects or a newly created application session alone do not establish authentication freshness.

Evidence assumptions follow the shared session context.

## Shared context

The [session scope, shared limits and verification context](../context/session-management.md) apply to this contract.
