---
id: PREETS-ONSITE-002
classifications:
  - Functional
dependencies:
  - PREETS-ONSITE-006
---

# Capture and correct service times

## Description

The end time of an on-site service record without an end time must be set to the current time when a coach explicitly indicates on that record that service has ended. Editing the start and end times, to reflect the service that actually occurred, must be
available to the coach.

## Rationale

The coach can capture the end without watching the clock while retaining the ability to correct recorded time.

## Sources

- Source: Handoff steps 3–4; Form, visit-log start/end fields. Source labels refer to the shared source context linked below.
- Product direction: the handoff supplies the proposed product direction.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#701](https://github.com/PathableAI-org/Pre-ETS/pull/701),
  makes PREETS-ONSITE-006 the one owner of editing without submission or approval; AC4 refers to it. No obligation
  changes.

## Acceptance criteria

1. When the coach explicitly indicates that service has ended on a record without an end time, the record captures the current date/time as its end without manual time entry.
2. Changing the recorded start time and the recorded end time, including values initially captured automatically, is available to the coach.
3. After a successful update, reopening the record displays the corrected times rather than reverting to the automatically captured values.
4. Recording an end time leaves the record editable without submission or approval, as PREETS-ONSITE-006 AC3 and AC4 set.

## Open questions

Date/time interpretation, validation, repeat end actions, and concurrent changes are undecided. No service-hour calculation or billable-time rule is established.

## Verification Plan

Application and browser Gherkin/BDD evidence demonstrates explicit end capture, correction of both service times, retention of successful corrections on reopening, and continued editing without submission or approval. Date/time, validation, repeated-action, and concurrency decisions remain verification conditions; no billable-time or duration-calculation claim is made.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [on-site scope, source review, adoption, and delivery gates](../context/on-site-job-coaching.md) qualify this contract.
