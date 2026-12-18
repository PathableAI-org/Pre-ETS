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

Keeping retrievable exact backup copies of ePHI and being able to restore them after loss of the primary data store is a direct duty under the HIPAA Security Rule's data backup and disaster recovery plan specifications wherever the deployment holds ePHI as a covered entity or business associate; where that status is not yet assessed, it is a product decision informed by the rule. Which product data counts as ePHI is a product decision informed by the rule: Pre-ETS treats all non-trivial product data as ePHI, as the glossary's PHI entry says. The approved backup scope and the approved recovery targets are product decisions informed by the rule, which sets no frequency, data-loss window or restore time. Criteria 1 and 4 cannot hold until they are chosen, so they are chosen before the infrastructure they govern is delivered.

Application records that outlive the application process under [PREETS-ONSITE-004](../data-input/PREETS-ONSITE-004.md) do not establish recovery after loss of the primary store. Restored copies keep the protection [PREETS-INFRA-003](PREETS-INFRA-003.md) sets and the retention [PREETS-INFRA-004](PREETS-INFRA-004.md) sets, and criterion 3 keeps recovery from widening access; who may use restored records in the application is [PREETS-HIPAA-002](../security/PREETS-HIPAA-002.md)'s.

## Sources

- [45 CFR 164.308(a)(7)(ii)(A)–(C), HIPAA Security Rule contingency plan](https://www.ecfr.gov/current/title-45/section-164.308)

## Acceptance criteria

1. The deployed infrastructure produces and retains retrievable exact copies of the protected datasets within the approved backup scope, including stored incomplete and ordinarily deleted records and their associations where the approved copy retention policy retains those records.
2. After loss of the primary store, infrastructure restores an actual backup into a replacement store without relying on the lost store or its application process; restored identities, tenant/owner associations, recorded values, and deletion status match the recovery point of the restored backup.
3. Restored data remains protected by infrastructure access restrictions and the approved infrastructure confidentiality protections; recovery does not expand access or turn ordinarily deleted records into visible records.
4. Infrastructure backup and restore behavior meets all of the following approved recovery targets:
   - the backup frequency;
   - the permitted data-loss window;
   - the restore-time target.

## Open questions

The approved backup scope and the approved recovery targets are not yet chosen. Backup scope/frequency, retention, acceptable data loss, restore-time targets, recovery-point selection, dependencies such as schema and keys, and infrastructure behavior needed for protected emergency continuity. Provider responsibilities, emergency-mode staffing and procedures, human recovery procedures, critical-business-operation selection, and contingency review programs remain deferred operational work. No zero-data-loss or continuous-availability guarantee is selected.

## Verification Plan

Deployed backup and restoration evidence with synthetic protected datasets demonstrates exact copies and restoration into replacement storage after a controlled loss of the primary store, preserving identities, associations, values, and deletion state. Measured backup-frequency, recovery-point and restore-time evidence shows whether behavior meets the approved recovery targets, and access observations demonstrate protection after restoration. Scope, retention, keys/schema, and recovery targets must be decided before execution; configuration, reloads, and ordinary process restart alone do not establish backup recovery. Recovery evidence does not establish emergency authorization under [PREETS-HIPAA-008](../security/PREETS-HIPAA-008.md), rights fulfilment under [PREETS-HIPAA-012](../security/PREETS-HIPAA-012.md), or HIPAA compliance.

Unresolved verification conditions follow the Open questions.
