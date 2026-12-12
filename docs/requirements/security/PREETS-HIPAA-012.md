---
id: PREETS-HIPAA-012
classifications:
  - Regulatory
---

# Application support for access, amendment, and disclosure accounting

## Owner / responsible boundary

Application record retrieval, amendment, and disclosure-information boundaries

## Description

This requirement applies only if the product maintains a designated record set or accountable disclosures for a covered
entity. The application must support all of the following under the approved rights-fulfillment authorization:

- retrieval and copy of records;
- incorporation or linkage of accepted amendments;
- retrieval of applicable disclosure-accounting information.

The accounting window must be the period that 45 CFR 164.528(a) sets for an accounting of disclosures.

## Rationale

An individual, and the covered entity answering their request, rely on obtaining the individual's records, on an accepted amendment travelling with them, and on learning who received their information. A failure withholds or misstates a record or a disclosure, or exposes records to someone without rights-fulfillment authority.

## Sources

- Source: [45 CFR 164.504(e)(2)(ii)(E)–(G)](https://www.ecfr.gov/current/title-45/section-164.504), [164.524](https://www.ecfr.gov/current/title-45/section-164.524), [164.526](https://www.ecfr.gov/current/title-45/section-164.526), and [164.528](https://www.ecfr.gov/current/title-45/section-164.528). Reviewed 2026-10-09; amendment/accounting and business-associate sources rechecked 2026-10-10.
- Scope decision: Maintainer direction (2026-10-10) retains supporting software capabilities and separates infrastructure from application requirements.
- Decision: Maintainer decision on 2026-12-12 has every use of these capabilities produce an audit record, whatever the approved risk-based audit coverage selects.
- Decision: Maintainer decision on 2026-12-12 has the Rationale state the consequence to whoever relies on this requirement instead of its scope or history; the contract is unchanged.

## Acceptance criteria

1. A requester who holds the approved rights-fulfillment authorization retrieves and copies the records within the approved designated-record-set and tenant scope, including retained records hidden by ordinary deletion; out-of-scope and unauthorized requests disclose no protected contents.
2. The application incorporates or links an amendment accepted by the authorized decision maker to the affected records so later authorized retrieval includes the amendment; unauthorized amendment attempts leave those records unchanged.
3. For each disclosure that is subject to accounting under 45 CFR 164.528 and falls within the accounting window, the application preserves and supplies its date, recipient, data description, and purpose.
4. These capabilities enforce the approved rights-fulfillment authorization without expanding ordinary coach access or requiring a participant portal. Each use of them produces an audit record, whatever the approved risk-based audit coverage selects.

## Open questions

The approved rights-fulfillment authorization and the approved designated-record-set scope are not yet decided. Designated-record-set and disclosure-category contract, authorized retrieval/amendment/accounting interface, copy format, amendment linkage, and failure outcomes. Human request verification, rights decisions, response deadlines, and contract allocation are deferred operational work; no participant portal or routine supervisor-sharing policy is selected.

## Related requirements

- [PREETS-HIPAA-002](PREETS-HIPAA-002.md) and [PREETS-HIPAA-004](PREETS-HIPAA-004.md) define access and audit safeguards.
- [PREETS-HIPAA-011](PREETS-HIPAA-011.md) defines application retention/disposal.
- [PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md) retains owner-only ordinary access.

## Verification Plan

Application evidence demonstrates authorized record retrieval/copy, accepted amendment linkage in subsequent retrieval, and disclosure-accounting fields for disclosures subject to accounting within the accounting window, including retained ordinarily deleted records, and an audit record for each use of these capabilities. Denial evidence covers unauthorized and out-of-scope access and unchanged state after denied amendments. Designated-record-set, disclosure-category, authorization, and interface decisions remain conditions; this evidence does not establish human rights decisions or response-deadline compliance.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
