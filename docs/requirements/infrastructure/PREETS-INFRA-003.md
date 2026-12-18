---
id: PREETS-INFRA-003
classifications:
  - Regulatory
---

# Infrastructure confidentiality for protected storage and transport

## Owner / responsible boundary

Deployed storage, transport, and platform key-management controls

## Description

Infrastructure storing or transmitting ePHI must enforce the approved infrastructure confidentiality protections.
Infrastructure storing or transmitting ePHI must restrict access to that data and its keys to authorized identities.

## Rationale

Participants and auditors rely on database volumes, backup copies, infrastructure-managed transfers and platform keys staying protected whatever the application does. A failure exposes a participant's protected data to anyone who reaches the storage, a backup, a network hop or a key directly.

Restricting access to ePHI to authorized identities is a direct duty under the HIPAA Security Rule's access control standard, and guarding ePHI in transmission against unauthorized access is a direct duty under its transmission security standard, wherever the deployment holds ePHI as a covered entity or business associate; where that status is not yet assessed, both are product decisions informed by the rule. Encryption of stored and transmitted ePHI is an addressable specification of that rule, which is why criterion 1 allows an approved alternative. Restricting access to the keys is a product decision informed by the rule, since it is what makes encryption protect the data. Which product data counts as ePHI is a product decision informed by the rule, as the glossary's PHI entry says.

These protections hold for infrastructure whatever the application does; the application's own handling of ePHI is [PREETS-HIPAA-006](../security/PREETS-HIPAA-006.md)'s, and the backup copies they protect include those [PREETS-HIPAA-007](PREETS-HIPAA-007.md) keeps.

## Sources

- [45 CFR 164.312(a)(1) access control, (a)(2)(iv) encryption and decryption, and (e) transmission security, HIPAA Security Rule](https://www.ecfr.gov/current/title-45/section-164.312)

## Acceptance criteria

1. Deployed database/storage volumes, backup copies, and infrastructure-managed network hops containing ePHI use the approved infrastructure confidentiality protections (encryption or an approved alternative), including during backup and restoration.
2. Direct infrastructure access to protected data and keys is restricted to authorized identities; unauthorized and revoked identities do not obtain protected contents or keys through those interfaces.
3. Replacement storage and recovery environments preserve the approved infrastructure confidentiality protections and the access restriction of criterion 2; successful application authentication alone does not establish access to infrastructure copies.

## Open questions

The approved infrastructure confidentiality protections are not yet decided. Selected storage/transport protection contract, infrastructure identities, algorithms, key-access/rotation behavior, and failure outcomes. Human key custody, approval of addressable controls, and provider responsibility allocation remain deferred operational work.

## Verification Plan

Deployed configuration assessments and runtime storage/transport/key-access evidence demonstrate the approved infrastructure confidentiality protections across primary storage, backups, infrastructure transfers, and replacement recovery environments. Authorized, unauthorized, and revoked identity observations establish access restrictions. Configuration and runtime observations support distinct claims; chosen safeguards, identities, rotation, and failure policy remain unresolved, and software evidence does not establish operational approval or provider responsibility allocation.

Unresolved verification conditions follow the Open questions.
