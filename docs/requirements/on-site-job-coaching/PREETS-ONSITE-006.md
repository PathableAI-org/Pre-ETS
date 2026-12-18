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

This requirement promises updates to service times and narratives only; participant-association correction and coach
reassignment need separately scoped requirements. Editing under this requirement is not a substitute for an authorized
amendment, audit, or retention process, which [PREETS-HIPAA-012](../security/PREETS-HIPAA-012.md),
[PREETS-HIPAA-004](../security/PREETS-HIPAA-004.md) and [PREETS-HIPAA-011](../security/PREETS-HIPAA-011.md) own.

## Rationale

The service record can be corrected as understanding develops without importing monthly-report governance. Keeping the regulated amendment, audit and retention processes with their own requirements is a product decision informed by HIPAA.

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

Participant-association correction and coach reassignment are not settled. How a successful creation or update is acknowledged, when edits are saved, failed writes and retries, concurrent edits, and the handling of unsaved values and pending writes are undecided. Which approvals or signatures apply to later reports is a discovery question.

## Verification Plan

Application and browser Gherkin/BDD evidence demonstrates reopening and updating the same non-deleted record’s times and optional narratives, including after end capture, without submission, approval, signatures, or locking, and independent entry, revision, and clearing of each narrative. The claim is bounded by the save, conflict, and failure contracts in Open questions; participant correction and coach reassignment remain outside this claim.

Unresolved verification conditions follow the Open questions.
