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

## Rationale

The browser timer normally explains expiration through a modal. Server enforcement must still deny an
expired action and provide understandable recovery when that action reaches the server before the modal
prevents interaction, or when browser timers do not run as expected. People using the application rely on
recovery to tell them truthfully why their session ended and whether the work they submitted was done.

## Sources

- Source: Maintainer-supplied discovery summary (2026-10-05), “Authentication and protected resources; Server-authoritative idle timeout.”
- Source clarification: Maintainer direction on 2026-10-05 authorizes accessible expiration recovery, addressing the [Copilot review comment](https://github.com/PathableAI-org/Pre-ETS/pull/112#discussion_r4184264246).
- Decision: Maintainer direction on 2026-10-12 replaces the originally accepted expired-SSR redirect policy.
  Fresh protected-page entry through a new tab, refresh, or browser back/forward navigation without a valid
  session starts tenant OIDC directly. Already-open authenticated tabs retain the blocking expiration modal.
  Expired or missing-record protected Server Actions return HTTP 401 and display dedicated unauthenticated
  recovery content with an explanation and Login action, without automatic OIDC. Explain expiration when
  known and an unavailable session when its cause is unknown. The active modal blocks in-page navigation;
  its expiration explanation and recovery are equivalent to the Server Action recovery content.
  Rendering mechanisms belong to engineering. No expiration-recognition retention period is required by
  this policy.

- Decision: Maintainer direction on 2026-11-16 ([#444](https://github.com/PathableAI-org/Pre-ETS/issues/444),
  decision 1) accepts one limitation of AC1. A submission made without page scripts that reaches the server in
  the instant between the protection gate admitting it and the action reading the session, while the session
  expires, may receive PREETS-SESSION-004's fresh-entry login redirect instead of the 401 recovery content. The
  protected operation still does not run and no protected content is returned. PREETS-SESSION-013 requires fresh
  provider authentication for that login, so the redirect cannot silently re-authenticate through existing
  single sign-on. No behavior change is required.
- Decision: Maintainer direction on 2026-11-16 (#444, decision 2) applies AC3 to the page that shows the
  recovery content. Protected text from earlier responses must not remain in that page's document, including
  framework render data serialized in inline scripts. Values that remain only in the page's script memory, which
  cannot be cleared without loading a new document, are a recorded limitation. PREETS-SESSION-012 records the
  same decision for expiration.
- Decision: Maintainer direction on 2026-11-17 ([#497](https://github.com/PathableAI-org/Pre-ETS/issues/497),
  confirmed during review of [#511](https://github.com/PathableAI-org/Pre-ETS/pull/511)) removes the requirement for
  screen-reader and other assistive-technology observations because no screen-reader testing capability is
  available, and restates the assistive-technology criteria as programmatic contracts: what the markup must
  expose, verified through the accessibility tree, rather than an observed announcement. Keyboard, pointer,
  and accessibility-tree evidence remains required. It changes AC4.
- Decision: Maintainer decisions on 2026-12-13, made while grilling
  [#742](https://github.com/PathableAI-org/Pre-ETS/issues/742), add AC5 and AC6 as outcomes, leaving their
  mechanisms to engineering. Recovery says a session expired only when it reached its idle deadline without a
  logout, in this tab or another, and otherwise that it is no longer available; "no longer available" for a real
  expiry stays acceptable. Recovery after a denied protected submission tells the person the operation was not
  performed, never says so about an operation that ran, and makes no claim when the outcome is unknown. Both hold
  on every path that shows recovery content, including the page returned to a submission made without page
  scripts.
- Decision: Maintainer answers on 2026-12-14 to questions raised while drafting AC5 and AC6 for
  [#712](https://github.com/PathableAI-org/Pre-ETS/issues/712). "No longer available" for a real expiry is
  acceptable only when that cause is not known to the system, so AC2 and PREETS-SESSION-012 AC4 stand unchanged and
  AC5 narrows what AC2 counts as known. A denied submission in AC6 is one the page knows was denied; a submission
  whose outcome the page does not know falls under AC6's rule that recovery makes no claim about it, even when the
  server denied it. The answers are recorded in [a comment on #712](https://github.com/PathableAI-org/Pre-ETS/issues/712#issuecomment-7712072326).
- Decision: Maintainer answers on 2026-12-14 to the second round of drafting questions for
  [#712](https://github.com/PathableAI-org/Pre-ETS/issues/712), recorded in [a comment on #712](https://github.com/PathableAI-org/Pre-ETS/issues/712#issuecomment-7712072326). Recovery says
  "expired" only for a session that was still valid when its idle deadline arrived; a session that a logout, a new
  session for the same browser or a removed record ended first is no longer available, even after its former
  deadline passes. A submission's own denial response reaching the page counts as the page knowing it was denied,
  so AC6 cannot be met by never knowing an outcome.
- Decision: Maintainer answers on 2026-12-14 to the third round of drafting questions for
  [#712](https://github.com/PathableAI-org/Pre-ETS/issues/712), recorded in [a comment on #712](https://github.com/PathableAI-org/Pre-ETS/issues/712#issuecomment-7712072326). Which expiries
  count as known is engineering's choice; AC2's duty and AC5's fallback therefore set no minimum, while AC5's limit
  on saying "expired" stays checkable. Recovery may say it could not tell whether a submitted operation was
  performed. PREETS-SESSION-012's expiration modal is not changed here.
- Decision: Maintainer answers on 2026-12-14 to the sixth round of review questions for
  [#712](https://github.com/PathableAI-org/Pre-ETS/issues/712), recorded in [a comment on #712](https://github.com/PathableAI-org/Pre-ETS/issues/712#issuecomment-7712072326).
  AC5 and AC6 use the glossary terms Known expiry and Known denial, added for them. AC6 applies to each submission
  on its own.
- Source: [#742](https://github.com/PathableAI-org/Pre-ETS/issues/742), "Telemetry exclusions, session recovery
  and backend denial after session end become requirements", Session recovery.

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
   not a known expiry.
6. When the recovery content follows a known denial, it tells the person that the operation was not performed.
   It never says this about an operation that was performed. When the page does not know a submission's outcome,
   the recovery content makes no claim about it; saying that the page could not tell whether the operation was
   performed is not a claim about it. Each statement applies to one submission; the recovery content says nothing
   about one submission from the outcome of another.
7. Criteria 5 and 6 hold on every path that shows the recovery content, including the recovery page returned to
   a submission made without page scripts.

## Open questions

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
establish that the explanation and the named authenticate-again control are exposed. Screen-reader and other assistive-technology observations are not required, by the 2026-11-17 maintainer decision above; the accessibility tree does not establish what a particular screen reader announces, and the contract does not claim it. Compare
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

Evidence assumptions follow the shared session context.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
