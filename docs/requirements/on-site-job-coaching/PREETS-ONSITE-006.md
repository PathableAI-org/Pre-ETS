---
id: PREETS-ONSITE-006
classifications:
  - Functional
---

# Update an existing record without approval gates

## Description

A coach's own non-deleted on-site service record must be available to the coach to reopen and to update its service
times and optional narratives, without a submission or approval lifecycle. Entering, revising, and clearing each
narrative independently of the others must be available to the coach whether creating or updating a record.

## Rationale

The service record can be corrected as understanding develops without importing monthly-report governance.

## Sources

- Source: Handoff steps 7–8. Source labels refer to the shared source context linked below.
- Refinement: PR #129 review follow-up (2026-10-10) limits the editing promise to service times and narratives; participant correction and coach reassignment remain unresolved.
- Product direction: the handoff supplies the proposed product direction.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#701](https://github.com/PathableAI-org/Pre-ETS/pull/701),
  makes this requirement the one owner of editing without lifecycle gates and of editing each narrative independently;
  PREETS-ONSITE-002 and PREETS-ONSITE-003 refer to it. AC5 states the independent narrative editing that PREETS-ONSITE-003
  AC3 stated, and AC4 lists the gates it already excluded. No obligation changes.

## Acceptance criteria

1. After the coach creates and leaves a record, reopening it and updating its service times and optional narratives are available to the coach.
2. Successful changes update the existing record rather than requiring a replacement record to be created.
3. Editing remains available after an end time is recorded.
4. Creating, reviewing, and updating the record require none of the following:
   - a draft, submitted, or approved lifecycle state;
   - supervisor approval;
   - signatures;
   - locking.
5. Entering, revising, and clearing each narrative value independently, without completing the other narratives, are available to the coach when creating or updating the record.

## Open questions

Participant-association correction and coach reassignment are not settled. Save, conflict, and failure behavior are undecided.

## Verification Plan

Application and browser Gherkin/BDD evidence demonstrates reopening and updating the same non-deleted record’s times and optional narratives, including after end capture, without submission, approval, signatures, or locking, and independent entry, revision, and clearing of each narrative. The claim is bounded by the save, conflict, and failure contracts in Open questions; participant correction and coach reassignment remain outside this claim.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [on-site scope, source review, adoption, and delivery gates](../context/on-site-job-coaching.md) qualify this contract.
