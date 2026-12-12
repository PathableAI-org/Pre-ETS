---
id: PREETS-HIPAA-004
classifications:
  - Regulatory
---

# Audit controls and activity examination

## Owner / responsible boundary

Application audit and audit-storage owners

## Description

The software must record activity involving ePHI within the approved risk-based audit coverage. The software must make
each resulting audit record available for examination by an authorized reviewer through protected audit controls.

## Rationale

HIPAA's audit controls standard requires mechanisms that record and examine activity in systems that contain or use ePHI, and information system activity review depends on those records. If activity goes unrecorded, or its records can be read, altered or deleted without authorization or cannot be retrieved, a reviewer cannot establish who accessed or changed a participant's record, and inappropriate access goes undetected.

## Sources

- Source: [45 CFR 164.312(b)](https://www.ecfr.gov/current/title-45/section-164.312) and [164.308(a)(1)(ii)(D)](https://www.ecfr.gov/current/title-45/section-164.308). Reviewed 2026-10-09; applicability follows the shared HIPAA scope linked below.
- Decision: Maintainer PHI-handling assumption supplied 2026-10-09.
- Decision: Maintainer decision on 2026-12-12 has every audit record identify actor, target, time, action and outcome, dropping "as needed for examination".

## Acceptance criteria

1. The software records the access, change, deletion, undo, and privileged-action activity that the approved risk-based audit coverage selects. Each audit record the software produces identifies its actor, target, time, action, and outcome.
2. Audit records remain protected from unauthorized access, alteration, and deletion, and are retrievable for examination through an authorized software path; ordinary record deletion does not defeat the approved risk-based audit coverage.

## Open questions

The approved risk-based audit coverage, the selection of the activity to record, is not yet decided. Event coverage, clock handling, retention enforcement, audit failure outcomes, tamper protections, and authorized
audit-retrieval behavior require software contracts. Reviewer assignment, recurring review cadence, and human
follow-up/escalation are deferred operational work. No event-sourcing architecture or full narrative copies are selected.

## Verification Plan

Application and audit-storage evidence demonstrates that activity within the approved risk-based audit coverage produces audit records, that every audit record the software produces identifies actor, target, time, action, and outcome, including a record another requirement requires whatever that coverage selects, and that authorized reviewers can retrieve those records, including after ordinary record deletion. Access and integrity evidence demonstrates protection against unauthorized audit retrieval, alteration, and deletion. Coverage, retention, clock, and failure contracts remain verification conditions; a coverage definition alone does not establish recording, and this evidence does not establish recurring human examination.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
