---
id: PREETS-ONSITE-009
classifications:
  - Functional
dependencies:
  - PREETS-SESSION-008
  - PREETS-SESSION-009
---

# Disable form inputs during detected connectivity failure

## Description

A connectivity failure, a loss of a server-dependent data-input form's communication with the server, must be detected
while an authorized user is using the form, without waiting for the user to act on the form. The form's inputs must be
disabled during a detected connectivity failure. Those inputs must be usable again if all of the following are true:

- restored connectivity has been detected;
- authenticated access remains valid.

What counts as a connectivity failure, and when connectivity counts as restored, follows the thresholds and failure
scope that remain open below.

This requirement covers, for server-dependent data-input forms: detecting connectivity failure and recovery while
such a form is in use, disabling and re-enabling its inputs, and keeping automatic connection checks from renewing the
idle deadline. Server-authoritative expiration under the session requirements continues to apply throughout failure and recovery.

## Rationale

The user needs to know when the application cannot communicate with the server before continuing form entry.

## Sources

- Source: Maintainer clarification (2026-10-09): a heartbeat endpoint must detect network issues and disable form inputs until they are resolved.
- Scope refinement: Maintainer request (2026-10-09) separates shared data-input behavior from on-site policies; the historical ID is retained.
- Product direction: this clarification supplies the proposed behavior and endpoint constraint.
- Decision: Maintainer direction on 2026-11-17 ([#497](https://github.com/PathableAI-org/Pre-ETS/issues/497),
  confirmed during review of [#511](https://github.com/PathableAI-org/Pre-ETS/pull/511)) removes the requirement for
  screen-reader and other assistive-technology observations because no screen-reader testing capability is
  available, and restates the assistive-technology criteria as programmatic contracts: what the markup must
  expose, verified through the accessibility tree, rather than an observed announcement. Keyboard, pointer,
  and accessibility-tree evidence remains required. It changes AC3 and leaves the open focus/announcement decision open.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#701](https://github.com/PathableAI-org/Pre-ETS/pull/701),
  confirms that this requirement is the separate pending requirement of the 2026-10-12 session scope decision only for
  heartbeat monitoring and input disabling, and only on server-dependent data-input forms. A future session
  requirement owns server-unreachable tab behavior, an offline browser-expiration policy and input disabling outside
  these forms. The same direction adds the PREETS-SESSION-008 dependency, on whose expiration AC4 relies.

## Acceptance criteria

1. A connectivity failure that occurs while the data-input form is in use disables the form’s inputs, as criterion 2 sets, without the user submitting, saving, or otherwise acting on the form.
2. When a connectivity failure is detected, the form’s inputs become disabled and cannot be edited through pointer, keyboard, or touch interaction.
3. The form communicates the connectivity problem and disabled state accessibly. The connectivity problem is exposed through a programmatic announcement that assistive technology can convey: the connectivity message is exposed in the accessibility tree through the mechanism the open focus/announcement decision selects, and each disabled input's disabled state is exposed in the accessibility tree.
4. Once restored connectivity is detected, the form’s inputs become usable again if authenticated access remains valid; recovery does not bypass logout or session expiration.
5. Automatic connection checks do not renew the idle deadline, consistent with [PREETS-SESSION-009](../session/PREETS-SESSION-009.md).
6. Working or restored connectivity does not represent confirmation that a record creation or update has been saved; write success remains independently established under the adopting workflow’s save contract, including PREETS-ONSITE-004 where adopted.

## Design constraints

A heartbeat endpoint is explicitly requested by the maintainer’s 2026-10-09 clarification: the application detects
connectivity failure and recovery by monitoring communication with it while the form is in use, and its automatic
requests are the connection checks of criterion 5. Its route, response contract, authentication behavior, and polling
mechanism remain design decisions; successful communication alone does not establish persistence availability.

## Open questions

This requirement does not define how idle warnings, browser-side expiration at a local deadline or on resume, and
the concealment of protected content behave while the server is unreachable, an offline browser-expiration policy, or
disabling input outside server-dependent data-input forms. That behavior is undecided; the 2026-12-12 decision assigns
it to a future session requirement, not yet written (see [PREETS-SESSION-010](../session/PREETS-SESSION-010.md) and
[PREETS-SESSION-012](../session/PREETS-SESSION-012.md)).

Polling interval, timeout and failure/recovery thresholds; initial connectivity-check behavior; which service
failures count as connectivity failures; pending-write handling and the treatment of unsaved values; the scope
of other actions during the disabled state; and focus/announcement behavior during failure and recovery are
undecided. Offline editing or queuing is not established by this requirement.

## Related requirements

Applied by [On-site job-coaching service records](../context/on-site-job-coaching.md#shared-data-input-requirements).

## Verification Plan

Browser/application Gherkin evidence under controlled heartbeat communication failure and recovery demonstrates detection while the user is not acting on the form, input disabling across pointer, keyboard, and touch interaction, accessible communication, and re-enabling only with valid authenticated access. Browser evidence reads the rendered accessibility tree to establish the programmatic announcement and the disabled-state exposure, and keyboard evidence establishes focus under the selected interaction contract. Screen-reader and other assistive-technology observations are not required, by the 2026-11-17 maintainer decision above; the accessibility tree does not establish what a particular screen reader announces, and the contract does not claim it. Authoritative session evidence demonstrates that automatic heartbeats do not renew idle expiry; independent write evidence distinguishes heartbeat reachability from successful persistence. Thresholds and failure scope remain unresolved; finite cases do not establish detection of every network or storage failure.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [shared data-input applicability and delivery decisions](../context/data-input-workflows.md) qualify this contract.
