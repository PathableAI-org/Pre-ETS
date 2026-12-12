---
id: PREETS-INFRA-004
classifications:
  - Regulatory
---

# Infrastructure enforcement of protected-copy retention and disposal

## Owner / responsible boundary

Deployed storage, backup-retention, and infrastructure deletion controls

## Description

Infrastructure must protect retained ePHI copies. Infrastructure must enforce the approved copy retention policy, with
its holds and disposal rules, for the storage and backup copies it owns.

## Rationale

Participants and auditors rely on infrastructure copies of a participant's data staying protected while retained and being destroyed only as the approved copy retention policy permits. A failure leaves a retained copy exposed, destroys a copy that the policy or a hold still requires, or brings disposed records back on restore.

## Sources

- Source: [45 CFR 164.310(d)](https://www.ecfr.gov/current/title-45/section-164.310) and [HHS record-retention FAQ](https://www.hhs.gov/hipaa/for-professionals/faq/does-hipaa-require-covered-entities-to-keep-medical-records-for-any-period/index.html). Reviewed 2026-10-09; applicability follows the shared PHI-handling assumption.
- Scope decision: Maintainer direction (2026-10-10) retains supporting software capabilities and separates infrastructure from application requirements.
- Decision: Maintainer decision on 2026-12-12 moves the evidence statements of former criterion 4, on disposal evidence and on what deletion or expiry configuration alone does not establish, to the Verification Plan; the contract is unchanged.
- Decision: Maintainer decision on 2026-12-12 has the Rationale state the consequence to whoever relies on this requirement instead of its scope or history; the contract is unchanged.

## Acceptance criteria

1. Storage and backup copies retained under the approved copy retention policy remain protected by infrastructure access restrictions and the approved infrastructure confidentiality protections, including after application records are ordinarily or permanently deleted.
2. Infrastructure retention and deletion enforce the approved copy retention policy and its holds: copies that policy still requires are not destroyed, and authorized eligible disposal removes copies within the approved infrastructure copy scope.
3. A retained backup containing records removed from the application remains protected until the approved copy retention policy permits its disposal. Recovery applies the approved post-restore disposal handling to records disposed of after that backup's recovery point before restored data becomes available for application access; recovery does not silently reintroduce disposed records contrary to the approved copy retention policy.

## Open questions

The approved copy retention policy, the approved infrastructure copy scope, and the approved post-restore disposal handling are not yet decided. Infrastructure copy inventory, retention/hold contract and granularity, authorized disposal, deletion failure outcomes, evidence from externally managed storage, and post-restore handling of intervening disposals. Legal/contract retention schedules and physical media sanitization remain deferred operational work; no blanket six-year service-record retention is selected.

## Related requirements

- Separates infrastructure copies from [PREETS-HIPAA-011](../security/PREETS-HIPAA-011.md).
- Applies during restoration under [PREETS-HIPAA-007](PREETS-HIPAA-007.md).
- [PREETS-INFRA-003](PREETS-INFRA-003.md) protects retained copies.

## Verification Plan

Deployed storage/backup evidence demonstrates protection of retained copies, hold and retention enforcement, and authorized eligible disposal, including after application deletion. Restoration evidence demonstrates the approved post-restore disposal handling of intervening disposals before application exposure. Disposal evidence identifies the copy scope and result, and copy-specific results bound the disposal claim. Policy, inventory, granularity, failure, and restore-handling decisions remain conditions; application deletion or expiry configuration alone does not establish copy destruction or physical-media sanitization.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
