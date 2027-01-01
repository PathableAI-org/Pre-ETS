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
