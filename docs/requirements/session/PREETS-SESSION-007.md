---
id: PREETS-SESSION-007
classifications:
  - Functional
---

# Explicit recovery for expired or missing sessions

## Description

A protected frontend Server Action that encounters an expired session or a missing session record must do all of the
following, except as AC1 allows for a submission made without page scripts:

- return HTTP 401;
- deny the protected operation;
- display dedicated unauthenticated recovery content with an explanation and an explicit Login action.

The recovery content must also say that the session expired only when it did, tell the person that the operation of
a known denial was not performed, and make no claim about a submission whose outcome the page does not know.

This outcome need not use an HTTP redirect or a particular rendering mechanism. A fresh entry to a protected page must
follow PREETS-SESSION-004's fresh-entry flow instead.

Connection-loss behavior is outside this contract.

## Rationale

The browser timer normally explains expiration through a modal. Server enforcement must still deny an
expired action and provide understandable recovery when that action reaches the server before the modal
prevents interaction, or when browser timers do not run as expected. People using the application rely on
recovery to tell them truthfully why their session ended and whether the work they submitted was done.

## Acceptance criteria

1. A protected Server Action encountering an expired session or missing session record returns actual HTTP
   401, does not execute its protected operation, and displays dedicated unauthenticated recovery content
   without automatically initiating OIDC. An HTTP redirect is not required. A submission made without page scripts
   that is admitted while its session is valid, and whose session's deadline passes before the action checks the
   session, may instead receive PREETS-SESSION-004's fresh-entry sign-in redirect. Its protected operation still does not run, no protected
   content is returned, and the sign-in it starts requires fresh authentication under PREETS-SESSION-013.
2. The recovery content is available without authentication, explains expiration when known or that the
   session is no longer available when its cause is unknown, and provides an explicit Login action.
3. Protected content is not returned or exposed in the expired- or missing-session recovery response. Once the
   recovery content replaces protected content in a page, no protected text from earlier responses remains in that
   page's document, inline script content included. Values that remain only in the
   page's script memory, which cannot be cleared without loading a new document, are outside this criterion.
4. The recovery content is exposed programmatically so that assistive technology can present it: its explanation is exposed in the accessibility tree, and the authenticate-again action is exposed as a control with an accessible name. Keyboard users can locate and activate that action with visible focus and appropriate focus movement.
5. The recovery content says the session expired only when the session remained valid until its idle deadline
   arrived. A session that any of the following ended before its deadline did not expire, even after its former
   deadline passes, and for it the recovery content says the session is no longer available:
   - a logout;
   - a new session established for the same browser;
   - removal of its record.

   Saying the session is no longer available when it reached its idle deadline is acceptable when that expiry is
   not a known expiry. PREETS-SESSION-014 AC1's removed-record exception, which lets an open tab show the expired state for a
   removed record, does not apply to recovery content.
6. When the recovery content follows a known denial, it tells the person that the operation was not performed.
   It never says this about an operation that was performed. When the page does not know a submission's outcome,
   the recovery content makes no claim about it; saying that the page could not tell whether the operation was
   performed is not a claim about it. Each statement applies to one submission; the recovery content says nothing
   about one submission from the outcome of another.
7. Criteria 5 and 6 hold on every path that shows the recovery content, including the recovery page returned to
   a submission made without page scripts.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

None for expired- or missing-session Server Action recovery. API/backend expiration responses remain deferred.
Engineering chooses how to render the recovery content while preserving HTTP 401 and preventing protected
content from being returned or exposed.
