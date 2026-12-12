---
id: PREETS-SESSION-009
classifications:
  - Functional
---

# Qualifying browser activity

## Description

An event must be considered qualifying activity if it is any of the following:

- a deliberate authenticated application request, including fetching a page or submitting a form;
- intentional interaction with a meaningful application input.

Qualifying activity must be communicated to the server so that it renews a still-valid session. Meaningful
interaction includes clicks, typing, and user-driven focus changes. A session must not be renewed by any of the
following:

- mouse movement;
- automatic background traffic unrelated to qualifying activity.

In-page qualifying interaction must reach the server within activity communication windows. A Continue or a logout
must reach the server at once.

- The activity communication window must be 60 seconds.

This contract does not define heartbeat monitoring, connection-loss input handling, or an offline browser-expiration
policy. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) holds heartbeat monitoring and disabling form inputs
during detected connectivity failure for server-dependent data-input forms.

## Rationale

Activity should reflect use of the application rather than incidental events.

## Sources

- Source: Maintainer-supplied discovery summary (2026-10-05), “Browser-side inactivity protection.”
- Decision: Maintainer direction on 2026-10-12 counts all deliberate authenticated requests, including page
  fetching and form submission, plus meaningful input interaction such as clicks, typing, and focus changes.
  Mouse movements do not count. Focus activity is user-driven; automatic or programmatic focus changes and
  background requests do not establish deliberate interaction.

- Scope decision: Maintainer direction on 2026-10-12 assigns heartbeat endpoint behavior and disabling
  input when the connection drops to a separate pending requirement. No ID or reviewed contract for that
  requirement was supplied here. This contract does not define heartbeat, connection-loss input handling,
  or an offline browser-expiration policy; existing server-authoritative expiration remains binding.

- Decision: Maintainer direction on 2026-11-09 resolves B5 activity communication delay. In-page qualifying
  interaction is communicated in 60-second windows measured from the session's most recent in-page activity
  communication: interaction with no such communication in the previous 60 seconds is sent immediately and opens
  a window; interaction within an open window is coalesced and sent when it ends; interaction when the
  authoritative deadline is less than 60 seconds away is sent immediately. Continue and logout are never coalesced. See the
  [session delivery plan](../../delivery/session-management.md#b5-browser-timing-and-resume-decision-2026-11-09).
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#702](https://github.com/PathableAI-org/Pre-ETS/pull/702),
  assigns disabling input outside server-dependent data-input forms when the connection drops, and an offline
  browser-expiration policy, to a future session requirement written once the maintainer sets its policy.
  PREETS-ONSITE-009 holds heartbeat monitoring and input disabling on server-dependent data-input forms.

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

Disabling input outside server-dependent data-input forms when the connection drops, and an offline
browser-expiration policy, are undecided; the 2026-12-12 decision assigns them to a future session requirement, not
yet written. PREETS-ONSITE-009 covers heartbeat monitoring and input disabling for server-dependent data-input forms.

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

Evidence assumptions follow the shared session context. Connectivity-loss input and heartbeat evidence
belong to PREETS-ONSITE-009 where it applies and are not claimed by this contract. Unresolved verification conditions follow the Open questions above.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
