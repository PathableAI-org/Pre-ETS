---
id: PREETS-SESSION-012
classifications:
  - Functional
dependencies:
  - PREETS-SESSION-010
  - PREETS-SESSION-014
---

# Protected content obscured after expiration

## Description

Every open application tab sharing a session must enter a synchronized expired state when the session reaches its
deadline, if PREETS-SESSION-014 puts that ending in the expired state, except a tab that PREETS-SESSION-014 AC1's
exception after an expiry lets show the signed-out notice instead. A single tab may also show the expired state
where PREETS-SESSION-014 AC1's removed-record exception lets it, without putting any other sharing tab in it. Wherever a tab shows the
expired state, the expired state must do all of the following:

- obscure previously rendered protected information;
- present a blocking expiration modal with explicit reauthentication.

Every running sharing tab must conceal protected content within the synchronization bound, measured from the deadline,
that PREETS-SESSION-010 defines, if the server is reachable. A tab must not enter the expired state before the server
session ends.

Connection-loss behavior is outside this contract.

## Rationale

Server rejection alone cannot protect sensitive information already rendered, including PHI.

## Acceptance criteria

1. At expiration, protected information already rendered in every session-sharing tab is no longer readable; while
   the server is reachable, this happens within the synchronization bound, as AC6 sets. Once the expired state
   replaces protected content, no protected text from earlier responses remains in the tab's document, inline script
   content included. Values that remain only in the page's script memory, which cannot be cleared without loading a
   new document, are outside this criterion. PREETS-SESSION-007 AC3 sets the same for its recovery content.
2. The blocking expiration modal is shown only where PREETS-SESSION-014 puts a tab in the expired state or lets it
   show the expired state. It
   explains expiration and offers explicit authentication again; dismissing or
   bypassing the modal exposes no protected information. In-page navigation is unavailable
   while the modal is active. Existing-tab refresh and browser back/forward navigation follow
   PREETS-SESSION-004’s fresh-entry policy.
3. Expired state propagates across session-sharing tabs for every ending that PREETS-SESSION-014 AC1's table puts in
   the expired state, except to a tab that PREETS-SESSION-014 AC1's exception after an expiry lets show the signed-out
   notice instead.
4. The modal shown in an already-open authenticated tab and PREETS-SESSION-007’s recovery content displayed after a
   protected Server Action encounters expiration convey equivalent expiration explanations and explicit recovery actions.
5. The expiration modal is exposed programmatically so that assistive technology can announce and present it: when it opens, it is exposed as a modal dialog whose accessible name identifies it and whose accessible description carries the expiration explanation, the authenticate-again action is exposed as a control with an accessible name, and focus moves into the modal. Keyboard users can activate reauthentication with visible focus. While the expired state remains, protected background information is unavailable to keyboard interaction and is not exposed in the accessibility tree.
6. While the server is reachable, every running sharing tab conceals protected content within the synchronization
   bound of the deadline. No running tab enters the expired state before the server session ends. A running tab that reaches its locally known
   deadline may temporarily conceal protected content while it confirms with the server; that temporary concealment
   is not the expired state, and the tab restores its content if the server confirms the session is still valid.
7. A resumed tab conceals protected content and confirms the session with the server as PREETS-SESSION-010 AC8 sets,
   including its back/forward-cache rule, which sends a restoration with no valid session to PREETS-SESSION-004's
   fresh-entry policy (AC2) instead of the modal. The temporary concealment of a tab resumed past its locally known
   deadline is not the expired state. Pixels the browser or operating system painted before page scripts run on
   resume are outside this criterion.
8. The best-effort exception of PREETS-SESSION-010 AC9, for a resumed tab that applies cross-tab renewal messages
   queued while it was suspended before its confirmation answers, applies to concealment under AC7, with the same
   bound as PREETS-SESSION-010 AC9 for ending its view, with the view PREETS-SESSION-014 sets, and the same server
   refusal of new protected information.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.
