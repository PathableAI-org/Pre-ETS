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

## Sources

- Source: [45 CFR 164.312(a)(2)(iv), (e)](https://www.ecfr.gov/current/title-45/section-164.312). Reviewed 2026-10-09; rechecked 2026-10-10. Encryption/alternative approval remains separate operational work.
- Scope decision: Maintainer direction (2026-10-10) retains supporting software capabilities and separates infrastructure from application requirements.
- Decision: Maintainer decision on 2026-12-12 has the Rationale state the consequence to whoever relies on this requirement instead of its scope or history; the contract is unchanged.

## Acceptance criteria

1. Deployed database/storage volumes, backup copies, and infrastructure-managed network hops containing ePHI use the approved infrastructure confidentiality protections (encryption or an approved alternative), including during backup and restoration.
2. Direct infrastructure access to protected data and keys is restricted to authorized identities; unauthorized and revoked identities do not obtain protected contents or keys through those interfaces.
3. Replacement storage and recovery environments preserve the approved infrastructure confidentiality protections and the access restriction of criterion 2; successful application authentication alone does not establish access to infrastructure copies.

## Open questions

The approved infrastructure confidentiality protections are not yet decided. Selected storage/transport protection contract, infrastructure identities, algorithms, key-access/rotation behavior, and failure outcomes. Human key custody, approval of addressable controls, and provider responsibility allocation remain deferred operational work.

## Related requirements

- Separates infrastructure protection from [PREETS-HIPAA-006](../security/PREETS-HIPAA-006.md).
- Applies to backups under [PREETS-HIPAA-007](PREETS-HIPAA-007.md).

## Verification Plan

Deployed configuration assessments and runtime storage/transport/key-access evidence demonstrate the approved infrastructure confidentiality protections across primary storage, backups, infrastructure transfers, and replacement recovery environments. Authorized, unauthorized, and revoked identity observations establish access restrictions. Configuration and runtime observations support distinct claims; chosen safeguards, identities, rotation, and failure policy remain unresolved, and software evidence does not establish operational approval or provider responsibility allocation.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
