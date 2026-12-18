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

Final disposition of ePHI copies under approved policies and procedures is a direct duty under the HIPAA Security Rule's device and media controls standard wherever the deployment holds ePHI as a covered entity or business associate; where that status is not yet assessed, it is a product decision informed by the rule. Sanitizing physical media is deferred operational work, as Open questions says. Keeping retained copies protected is the access control and encryption duty that [PREETS-INFRA-003](PREETS-INFRA-003.md) states. HIPAA sets no retention period for these copies, as the HHS FAQ says, so the approved copy retention policy and its holds are a product decision, or a client practice where a client's own records schedule sets them. Which product data counts as ePHI is a product decision informed by the rule, as the glossary's PHI entry says.

These rules cover the copies infrastructure owns; retention and disposal of application records is [PREETS-HIPAA-011](../security/PREETS-HIPAA-011.md)'s. Criterion 3 applies when [PREETS-HIPAA-007](PREETS-HIPAA-007.md) restores a backup.

## Sources

- [45 CFR 164.310(d), HIPAA Security Rule device and media controls](https://www.ecfr.gov/current/title-45/section-164.310)
- [HHS FAQ: does HIPAA require covered entities to keep medical records for any period?](https://www.hhs.gov/hipaa/for-professionals/faq/does-hipaa-require-covered-entities-to-keep-medical-records-for-any-period/index.html)

## Acceptance criteria

1. Storage and backup copies retained under the approved copy retention policy remain protected by infrastructure access restrictions and the approved infrastructure confidentiality protections, including after application records are ordinarily or permanently deleted.
2. Infrastructure retention and deletion enforce the approved copy retention policy and its holds: copies that policy still requires are not destroyed, and authorized eligible disposal removes copies within the approved infrastructure copy scope.
3. A retained backup containing records removed from the application remains protected until the approved copy retention policy permits its disposal. Recovery applies the approved post-restore disposal handling to records disposed of after that backup's recovery point before restored data becomes available for application access; recovery does not silently reintroduce disposed records contrary to the approved copy retention policy.

## Open questions

The approved copy retention policy, the approved infrastructure copy scope, and the approved post-restore disposal handling are not yet decided. Infrastructure copy inventory, retention/hold contract and granularity, authorized disposal, deletion failure outcomes, evidence from externally managed storage, and post-restore handling of intervening disposals. Legal/contract retention schedules and physical media sanitization remain deferred operational work; no blanket six-year service-record retention is selected.

## Verification Plan

Deployed storage/backup evidence demonstrates protection of retained copies, hold and retention enforcement, and authorized eligible disposal, including after application deletion. Restoration evidence demonstrates the approved post-restore disposal handling of intervening disposals before application exposure. Disposal evidence identifies the copy scope and result, and copy-specific results bound the disposal claim. Policy, inventory, granularity, failure, and restore-handling decisions remain conditions; application deletion or expiry configuration alone does not establish copy destruction or physical-media sanitization.

Unresolved verification conditions follow the Open questions.
