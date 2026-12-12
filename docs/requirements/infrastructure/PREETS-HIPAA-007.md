---
id: PREETS-HIPAA-007
classifications:
  - Regulatory
---

# Recover protected data from infrastructure backups

## Owner / responsible boundary

Deployed backup, storage, and recovery infrastructure

## Description

The infrastructure of a deployment that stores ePHI must do all of the following:

- maintain retrievable exact backup copies of the protected data within the approved backup scope;
- support restoration of protected data and its associations after loss of the primary data store.

## Rationale

Coaches, participants and auditors rely on a participant's records surviving the loss of the primary data store. A failure loses service records, or restores them detached from their tenant or owner, with wrong values, or with deleted records visible again.

## Sources

- Source: [45 CFR 164.308(a)(7)(ii)(A)–(C)](https://www.ecfr.gov/current/title-45/section-164.308). Reviewed 2026-10-09; rechecked 2026-10-10. The criteria define infrastructure capability; emergency-mode staffing and procedures remain deferred.
- Scope decision: Maintainer direction (2026-10-10) retains supporting software capabilities and separates infrastructure from application requirements.
- Decision: Maintainer decision (2026-10-10): choose backup frequency, acceptable data loss, and restore-time targets during infrastructure delivery planning, before delivering the affected infrastructure.
- Decision: Maintainer decision on 2026-12-12 has criterion 1 name the approved copy retention policy where it said "where retained by policy", and states criterion 2 as an outcome after loss of the primary store, with the controlled loss moved to the Verification Plan.
- Decision: Maintainer decision on 2026-12-12 has the Rationale state the consequence to whoever relies on this requirement instead of its scope or history; the contract is unchanged.

## Acceptance criteria

1. The deployed infrastructure produces and retains retrievable exact copies of the protected datasets within the approved backup scope, including stored incomplete and ordinarily deleted records and their associations where the approved copy retention policy retains those records.
2. After loss of the primary store, infrastructure restores an actual backup into a replacement store without relying on the lost store or its application process; restored identities, tenant/owner associations, recorded values, and deletion status match the recovery point of the restored backup.
3. Restored data remains protected by infrastructure access restrictions and the approved infrastructure confidentiality protections; recovery does not expand access or turn ordinarily deleted records into visible records.
4. Infrastructure backup and restore behavior meets all of the following approved recovery targets:
   - the backup frequency;
   - the permitted data-loss window;
   - the restore-time target.

## Open questions

The approved backup scope and the approved recovery targets are not yet chosen. Backup scope/frequency, retention, acceptable data loss, restore-time targets, recovery-point selection, dependencies such as schema and keys, and infrastructure behavior needed for protected emergency continuity. Provider responsibilities, human recovery procedures, critical-business-operation selection, and contingency review programs remain deferred operational work. No zero-data-loss or continuous-availability guarantee is selected.

## Related requirements

- [PREETS-ONSITE-004](../data-input/PREETS-ONSITE-004.md) covers application-process-independent durability; it does not establish backup recovery.
- [PREETS-INFRA-003](PREETS-INFRA-003.md) protects infrastructure copies and transfers.
- [PREETS-INFRA-004](PREETS-INFRA-004.md) applies retention and disposal policy to infrastructure copies.
- Application authorization remains governed by [PREETS-HIPAA-002](../security/PREETS-HIPAA-002.md).

## Verification Plan

Deployed backup and restoration evidence with synthetic protected datasets demonstrates exact copies and restoration into replacement storage after a controlled loss of the primary store, preserving identities, associations, values, and deletion state. Measured backup-frequency, recovery-point and restore-time evidence shows whether behavior meets the approved recovery targets, and access observations demonstrate protection after restoration. Scope, retention, keys/schema, and recovery targets must be decided before execution; configuration, reloads, and ordinary process restart alone do not establish backup recovery.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
