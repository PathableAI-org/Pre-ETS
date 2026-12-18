---
id: PREETS-ONSITE-007
classifications:
  - Functional
---

# Delete from ordinary workflow without destroying the record

## Description

Deleting a workflow record from the normal workflow must be available to an authorized user who is permitted to delete
it. A workflow record deleted from the normal workflow must meet all of the following:

- it is absent from ordinary views;
- its underlying record is preserved.

This requirement applies only to a workflow that explicitly adopts it, as on-site job-coaching service records do; it
imposes nothing on another workflow merely because that workflow contains inputs.
It grants no access beyond the adopting workflow's authorization policy, which for on-site service records is
[PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md). Deletion under this requirement is not a substitute for an
authorized amendment, audit, or retention process, which [PREETS-HIPAA-012](../security/PREETS-HIPAA-012.md),
[PREETS-HIPAA-004](../security/PREETS-HIPAA-004.md) and [PREETS-HIPAA-011](../security/PREETS-HIPAA-011.md) own; a
deleted record remains a protected record under PREETS-HIPAA-011.

## Rationale

Users can remove unwanted records while preserving the possibility of undo and future recovery decisions. Keeping the regulated amendment, audit and retention processes with their own requirements is a product decision informed by HIPAA.

## Acceptance criteria

1. Deletion of the record is available to the authorized user from the normal record workflow.
2. After successful deletion, the record is absent from the authorized user’s ordinary record views, including after reload or a new authenticated session.
3. Deletion preserves the record and its workflow associations and recorded values.
4. Normal workflow deletion does not permanently destroy the underlying record.

## Open questions

Direct access to a deleted record, retention period, later recovery, purge authority, and permanent deletion policy remain unresolved; no mechanism for any of them is selected. Immediate undo is specified separately in [PREETS-ONSITE-008](PREETS-ONSITE-008.md).

## Verification Plan

Application/persistence evidence demonstrates that ordinary deletion removes a record from ordinary views across reload and a fresh session while preserving its identity, associations, and values in persistent storage. UI absence alone cannot establish preservation. This evidence does not decide direct deleted-record access, retention duration, later recovery, or final disposal. Evidence is specific to the exercised workflow; verification in one adopting workflow does not by itself verify another.

Unresolved verification conditions follow the Open questions.
