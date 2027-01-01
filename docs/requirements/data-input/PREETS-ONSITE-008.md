---
id: PREETS-ONSITE-008
classifications:
  - Functional
dependencies:
  - PREETS-ONSITE-007
---

# Immediate deletion undo

## Description

An authorized user who has just deleted a workflow record they are permitted to delete must be offered an opportunity to
undo that deletion and restore that record to ordinary views.

This requirement applies only to a workflow that explicitly adopts it, as on-site job-coaching service records do; it
imposes nothing on another workflow merely because that workflow contains inputs.
It grants no access beyond the adopting workflow's authorization policy, which for on-site service records is
[PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md). Undo under this requirement is not a substitute for an
authorized amendment, audit, or retention process, which [PREETS-HIPAA-012](../security/PREETS-HIPAA-012.md),
[PREETS-HIPAA-004](../security/PREETS-HIPAA-004.md) and [PREETS-HIPAA-011](../security/PREETS-HIPAA-011.md) own.

## Rationale

An accidental deletion can be reversed in the workflow without introducing a general trash interface. Keeping the regulated amendment, audit and retention processes with their own requirements is a product decision informed by HIPAA.

## Acceptance criteria

1. Successful deletion immediately presents an undo opportunity within the current workflow.
2. Using that opportunity restores the same record to ordinary views with its workflow associations and recorded values intact.
3. The restored record is again available for an authorized user to open, review, and edit.
4. Immediate undo does not require finding a separate trash/recovery interface.

## Open questions

Undo duration, interaction and accessibility (keyboard, focus, and announcements), navigation/session-expiry behavior, and failed undo outcomes are undecided. A later recovery interface is out of scope.
