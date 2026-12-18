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

## Verification Plan

Application/HTTP evidence must establish actual HTTP 401 for protected Server Actions with expired sessions
or missing records, denial of their protected operations, and absence of protected content. Include expiry
between browser interaction and server receipt and disabled/delayed browser timers. Observing recovery content
alone does not establish the action’s status or absence of protected side effects. For a submission made without page scripts
that is admitted while its session is valid and whose deadline passes before the action checks the session, AC1
permits the fresh-entry redirect instead of HTTP 401; evidence must still show that no protected operation runs and no
protected content is returned on that path.

Browser Gherkin establishes that the denied action displays unauthenticated recovery content, explains known
expiration or an unavailable session without inventing its cause, and offers explicit Login without automatic
OIDC, and that no earlier protected text remains in the document, inline script content included. Complete
keyboard recovery with visible focus and appropriate focus movement, and read the rendered accessibility tree to
establish that the explanation and the named authenticate-again control are exposed. Screen-reader and other assistive-technology observations are not required, by maintainer decision, because no screen-reader testing capability is available, so AC4 is a
programmatic contract; the accessibility tree does not establish what a particular screen reader announces, and the contract does not claim it. Compare
recovery content for a known expiry with PREETS-SESSION-012’s modal for equivalent explanation and recovery.
Fresh entry through a new tab, refresh, or browser back/forward navigation belongs to PREETS-SESSION-004’s
automatic sign-in evidence.

Browser Gherkin establishes AC5 with and without page scripts: recovery says the session expired only after its
idle deadline passed with no logout, and says the session is no longer available after a logout in this tab or
another, including one followed by the former deadline passing, after a new sign-in in the same browser replaced
the session, and after a record removed before its deadline, including one followed by the former deadline passing.
A scenario that finds "no longer available" after a real expiry passes only when that expiry was not a known
expiry, and the evidence names what the implementation counts as a known expiry. Which expiries count as known is
engineering's choice, so evidence cannot require a minimum set of known expiries; it checks AC2 and AC5's fallback
against the implementation's known expiries, and AC5's limit on saying "expired" in every case. Recovery content
observed alone does not establish the session's cause: each scenario fixes the cause through the session's own
history. Showing the expiration explanation after the deadline passed does not, by itself, establish that the
session was still valid at its deadline.

Application/HTTP evidence paired with browser Gherkin establishes AC6 with and without page scripts: after a known
denial, recovery tells the person the operation was not performed, and the same scenario shows the operation left
no effect. The case it exercises includes the submission's own denial response reaching the page, with and without
page scripts. A scenario in which the operation was performed before recovery appears shows that recovery does not
say it was not performed. Where the page does not know a submission's outcome, evidence shows that recovery makes
no claim about the operation. Which situations leave an outcome unknown is engineering's mechanism; the evidence
names the one it exercises, and exercises at least a submission whose response the page never received. With
several submissions in flight from one page, evidence shows that each statement concerns its own submission.

Framework-specific rendering and transport behavior must be exercised at the actual
application boundary; no rendering mechanism is prescribed by this contract.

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
