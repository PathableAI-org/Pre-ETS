---
id: PREETS-HIPAA-011
classifications:
  - Regulatory
---

# Application enforcement of protected-record retention and disposal

## Owner / responsible boundary

Application record lifecycle and persistence interfaces

## Description

The application must safeguard retained protected records. The application must enforce the approved retention
policy, with its holds and disposal rules, at its record-lifecycle boundary.

## Rationale

Participants and auditors rely on a retained record, including one hidden by ordinary deletion, staying protected until the approved retention policy permits its disposal, and on each disposal being authorized and traceable. A failure exposes a retained record, destroys one that the policy or a hold still requires, or leaves a disposal that no one can account for.

## Sources

- Source: [45 CFR 164.310(d)](https://www.ecfr.gov/current/title-45/section-164.310) and [HHS record-retention FAQ](https://www.hhs.gov/hipaa/for-professionals/faq/does-hipaa-require-covered-entities-to-keep-medical-records-for-any-period/index.html). Reviewed 2026-10-09; applicability follows the shared HIPAA scope linked below.
- Scope decision: Maintainer direction (2026-10-10) retains supporting software capabilities and separates infrastructure from application requirements.
- Decision: Maintainer decision on 2026-12-12 has every final disposal produce an audit record, whatever the approved risk-based audit coverage selects.
- Decision: Maintainer decision on 2026-12-12 has the Rationale state the consequence to whoever relies on this requirement instead of its scope or history; the contract is unchanged.

## Acceptance criteria

1. Retained records, including records hidden by ordinary deletion, remain protected by tenant, identity, and authorized-access rules; ordinary deletion does not trigger final disposal.
2. The application denies a disposal request, including a direct request that bypasses ordinary views, if any of the following is true:
   - it conflicts with the approved retention policy;
   - it conflicts with an applicable hold.
3. An authorized disposal request that satisfies the approved retention policy removes the targeted application record and its copies within the approved application copy scope, and each final disposal produces an audit record, whatever the approved risk-based audit coverage selects. A denied request leaves the record and its associations unchanged.
4. Application disposal does not claim removal of infrastructure backups or other retained copies; their treatment follows the separately owned infrastructure policy-enforcement requirement.

## Open questions

The approved retention policy and the approved application copy scope are not yet decided. Approved retention/hold contract, disposal authority, application copy scope, interaction, failure outcomes, and effect on retained audit information. Setting legal/contract retention schedules, maintaining Security Rule compliance documents under 45 CFR 164.316, and physical media sanitization are deferred operational work. No retention duration or general trash interface is selected.

## Related requirements

- [PREETS-ONSITE-007](../data-input/PREETS-ONSITE-007.md) preserves ordinary deletion's non-destructive behavior.
- [PREETS-INFRA-004](../infrastructure/PREETS-INFRA-004.md) owns retention/disposal of infrastructure copies.
- [PREETS-HIPAA-012](PREETS-HIPAA-012.md) covers authorized access to retained records.
- [PREETS-HIPAA-004](PREETS-HIPAA-004.md) defines audit-record content and audit safeguards.

## Verification Plan

Application/persistence evidence demonstrates protection of retained and ordinarily deleted records, enforcement of holds and retention policy, and permitted final disposal with an audit record for every disposal. Denied or policy-conflicting disposal leaves records and associations unchanged. Approved policy and copy scope bound the claim; application removal does not establish destruction of infrastructure copies or physical media.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
