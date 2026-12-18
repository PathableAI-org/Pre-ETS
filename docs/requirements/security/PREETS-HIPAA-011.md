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

Ordinary deletion stays non-destructive, as [PREETS-ONSITE-007](../data-input/PREETS-ONSITE-007.md) requires.
Authorized access to retained records for an individual's rights is [PREETS-HIPAA-012](PREETS-HIPAA-012.md)'s, and the
content and safeguards of an audit record are [PREETS-HIPAA-004](PREETS-HIPAA-004.md)'s. Retention and disposal of
infrastructure copies, such as backups, belong to [PREETS-INFRA-004](../infrastructure/PREETS-INFRA-004.md), not to
this requirement.

## Rationale

Participants and auditors rely on a retained record, including one hidden by ordinary deletion, staying protected until the approved retention policy permits its disposal, and on each disposal being authorized and traceable. A failure exposes a retained record, destroys one that the policy or a hold still requires, or leaves a disposal that no one can account for.

Enforcing the approved retention policy is a product decision informed by HIPAA, which sets no retention period of its own for these records, as the linked HHS FAQ says. Safeguarding retained records and controlling their final disposal serve HIPAA's device and media controls standard, a direct regulatory duty wherever HIPAA applies to a deployment, as a covered entity or business associate, and to the data concerned, which is assessed apart from this requirement; for the rest of the data the product handles as PHI, they are a product decision informed by the regulation. Each criterion translates these into a software outcome; the regulation does not prescribe each outcome.

## Sources

- [HIPAA Security Rule, 45 CFR 164.310(d): device and media controls](https://www.ecfr.gov/current/title-45/section-164.310)
- [HHS FAQ: Does HIPAA require covered entities to keep medical records for any period of time?](https://www.hhs.gov/hipaa/for-professionals/faq/does-hipaa-require-covered-entities-to-keep-medical-records-for-any-period/index.html)

## Acceptance criteria

1. Retained records, including records hidden by ordinary deletion, remain protected by tenant, identity, and authorized-access rules; ordinary deletion does not trigger final disposal.
2. The application denies a disposal request, including a direct request that bypasses ordinary views, if any of the following is true:
   - it conflicts with the approved retention policy;
   - it conflicts with an applicable hold.
3. An authorized disposal request that satisfies the approved retention policy removes the targeted application record and its copies within the approved application copy scope, and each final disposal produces an audit record, whatever the approved risk-based audit coverage selects. A denied request leaves the record and its associations unchanged.
4. Application disposal does not claim removal of infrastructure backups or other retained copies; their treatment follows the separately owned infrastructure policy-enforcement requirement.

## Open questions

The approved retention policy and the approved application copy scope are not yet decided. Approved retention/hold contract, disposal authority, application copy scope, interaction, failure outcomes, and effect on retained audit information. Setting legal/contract retention schedules, maintaining Security Rule compliance documents under 45 CFR 164.316, and physical media sanitization are deferred operational work. No retention duration or general trash interface is selected.

## Verification Plan

Application/persistence evidence demonstrates protection of retained and ordinarily deleted records, enforcement of holds and retention policy, and permitted final disposal with an audit record for every disposal. Denied or policy-conflicting disposal leaves records and associations unchanged. Approved policy and copy scope bound the claim; application removal does not establish destruction of infrastructure copies or physical media, and software evidence does not establish HIPAA compliance.

Unresolved verification conditions follow the Open questions.
