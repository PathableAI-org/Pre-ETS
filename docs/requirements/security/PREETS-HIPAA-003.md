---
id: PREETS-HIPAA-003
classifications:
  - Regulatory
---

# Permitted use and minimum necessary exposure

## Owner / responsible boundary

Application and software data-handling owners

## Description

The software must enforce the approved permitted-use policy for uses and disclosures of PHI. The software must limit
PHI exposure to the minimum necessary if the minimum necessary standard applies.

## Rationale

The Privacy Rule permits uses and disclosures of PHI only as it allows, and requires limiting them to the minimum necessary where that standard applies. Software outputs such as exports, diagnostics, logs and telemetry reach recipients outside the application's ordinary record views, so a failure discloses a participant's PHI to a recipient or for a purpose that the approved permitted-use policy does not allow, and an auditor finds a use or disclosure the policy does not permit.

## Sources

- Source: [45 CFR 164.502(a), (b)](https://www.ecfr.gov/current/title-45/section-164.502) and [HHS minimum necessary guidance](https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/minimum-necessary-requirement/index.html). Reviewed 2026-10-09; applicability follows the shared HIPAA scope linked below.
- Decision: Maintainer PHI-handling assumption supplied 2026-10-09.
- Decision: Maintainer decision on 2026-12-12 moves the statement that software enforcement does not establish legal approval of the policy from criterion 1 to the Verification Plan; the contract is unchanged.

## Acceptance criteria

1. Application access and outputs follow the purposes, recipients, role-based data needs, and applicable minimum-necessary exceptions that the approved permitted-use policy sets.
2. Each of the following software outputs excludes PHI outside the data needs that the approved permitted-use policy sets for its purpose and recipient, and PHI the policy includes remains subject to the applicable software safeguards:
   - forms;
   - exports;
   - diagnostics;
   - logs;
   - traces;
   - heartbeat traffic;
   - analytics;
   - support tooling.
3. Through the responsible software path, a use or recipient that the approved permitted-use policy does not permit is denied, and outputs and access are limited to the minimum necessary where that standard applies. A documented exception to minimum necessary does not by itself permit an otherwise unpermitted use or disclosure.

## Open questions

The approved permitted-use policy is not yet decided. Software field/recipient mapping, telemetry allowlists, and behavior when an approved policy is unavailable or changes. Approval of purposes, recipients, disclosure authority, and legal exceptions is deferred operational work; implementation needs the applicable approved policy.

## Verification Plan

Application/output evidence with synthetic protected data demonstrates permitted-use and recipient enforcement and minimum-necessary exposure where applicable across the named software outputs. Policy assessment supplies the basis for purposes and exceptions; inspection alone does not establish runtime enforcement. The approved policy and field/recipient mappings are prerequisites to execution, and software evidence does not establish legal approval of that policy.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
