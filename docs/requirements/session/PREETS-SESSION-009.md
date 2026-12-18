---
id: PREETS-SESSION-009
classifications:
  - Functional
---

# Qualifying browser activity

## Description

An event must be considered qualifying activity if it is any of the following:

- a deliberate authenticated application request, including fetching a page or submitting a form;
- intentional interaction with a meaningful application input, including clicks, typing, and user-driven focus
  changes.

Qualifying activity must be communicated to the server so that it renews a still-valid session. A session must not be
renewed by any of the following:

- mouse movement;
- automatic background traffic unrelated to qualifying activity.

In-page qualifying interaction must reach the server within activity communication windows. A Continue or a logout
must reach the server at once.

- The activity communication window must be 60 seconds.

This contract does not define heartbeat monitoring. Connection-loss behavior is outside this contract. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) holds heartbeat monitoring and disabling form inputs
during detected connectivity failure for server-dependent data-input forms.

## Rationale

Activity should reflect use of the application rather than incidental events.

Coalescing in-page interaction keeps activity communication bounded. Because the server renews on receipt, the idle
period may begin up to one activity communication window after the user's last interaction.

## Acceptance criteria

1. Deliberate authenticated requests, including page fetching and form submission, plus intentional control
   activation, keyboard interaction, text entry, touch interaction, and user-driven focus changes involving
   meaningful application inputs must count as qualifying activity. When received by the server before
   expiration, this activity renews the still-valid session. Programmatic focus changes alone do not qualify.
2. Raw pointer movement alone never renews the session.
3. Automatic polling or background traffic unrelated to qualifying activity never renews the session.
4. Qualifying activity communicated after expiration does not revive authenticated access.
5. In-page qualifying interaction (control activation, typing, keyboard or touch interaction, and user-driven focus
   changes) is communicated to the server in activity communication windows, each measured from the session's most
   recent in-page activity communication, whichever sharing tab sent it:
   - interaction when no in-page activity communication was sent in the previous activity communication window is
     sent at once and opens a new window;
   - interaction within an open window is coalesced and sent once when that window ends, so no interaction waits
     longer than one activity communication window;
   - interaction when the session's deadline is less than one activity communication window away is sent at once.
6. Continue and logout are communicated to the server at once and are never coalesced.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

## Verification Plan

Browser Gherkin exercises semantic controls and raw movement with controllable time, observing authoritative renewal or expiration. HTTP/application evidence must distinguish deliberate page fetches and form submissions from automatic
background requests. Browser evidence must establish authoritative renewal from meaningful clicks, typing,
keyboard/touch interaction, and user-driven focus changes, including exclusion of programmatic focus changes
and raw mouse movement. With controllable time, browser evidence must establish that interaction with no in-page
activity communication in the previous activity communication window, including interaction in another sharing tab,
and interaction less than one activity communication window before the deadline renew immediately; that repeated
interaction within an open window, including interaction after its first renewal completes, is coalesced; that
coalesced interaction renews no later than one activity communication window after it occurs; and that Continue and
logout reach the server at once, never coalesced. Merely observing a browser event or network call is insufficient.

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

Connectivity-loss input and heartbeat evidence
belong to PREETS-ONSITE-009 where it applies and are not claimed by this contract. Unresolved verification conditions follow the Open questions above.
