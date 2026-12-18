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

[PREETS-HIPAA-002](PREETS-HIPAA-002.md) and [PREETS-HIPAA-004](PREETS-HIPAA-004.md) state the access and audit
safeguards in general, and [PREETS-HIPAA-011](PREETS-HIPAA-011.md) states retention and disposal of the records; this
requirement applies them to these capabilities. These capabilities do not expand the owner-only ordinary access that
[PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md) defines.

## Rationale

An individual, and the covered entity answering their request, rely on obtaining the individual's records, on an accepted amendment travelling with them, and on learning who received their information. A failure withholds or misstates a record or a disclosure, or exposes records to someone without rights-fulfillment authority.

These obligations are regulatory requirements: they serve HIPAA's individual-rights standards and the business-associate contract terms that carry them, a direct regulatory duty wherever HIPAA applies to a deployment, as a covered entity or business associate, and to the data concerned, which is assessed apart from this requirement; for the rest of the data the product handles as PHI, they are a product decision informed by the regulation. Each criterion translates them into a software outcome; the regulation does not prescribe each outcome.

## Sources

- [HIPAA Privacy Rule, 45 CFR 164.504(e)(2)(ii)(E) to (G): business-associate contract terms for access, amendment and accounting](https://www.ecfr.gov/current/title-45/section-164.504)
- [HIPAA Privacy Rule, 45 CFR 164.524: access of individuals to protected health information](https://www.ecfr.gov/current/title-45/section-164.524)
- [HIPAA Privacy Rule, 45 CFR 164.526: amendment of protected health information](https://www.ecfr.gov/current/title-45/section-164.526)
- [HIPAA Privacy Rule, 45 CFR 164.528: accounting of disclosures of protected health information](https://www.ecfr.gov/current/title-45/section-164.528)

## Acceptance criteria

1. A requester who holds the approved rights-fulfillment authorization retrieves and copies the records within the approved designated-record-set and tenant scope, including retained records hidden by ordinary deletion; out-of-scope and unauthorized requests disclose no protected contents.
2. The application incorporates or links an amendment accepted by the authorized decision maker to the affected records so later authorized retrieval includes the amendment; unauthorized amendment attempts leave those records unchanged.
3. For each disclosure that is subject to accounting under 45 CFR 164.528 and falls within the accounting window, the application preserves and supplies its date, recipient, data description, and purpose.
4. These capabilities enforce the approved rights-fulfillment authorization without expanding ordinary coach access or requiring a participant portal. Each use of them produces an audit record, whatever the approved risk-based audit coverage selects.

## Open questions

The approved rights-fulfillment authorization and the approved designated-record-set scope are not yet decided. Designated-record-set and disclosure-category contract, authorized retrieval/amendment/accounting interface, copy format, amendment linkage, and failure outcomes. Human request verification, rights decisions, response deadlines, and contract allocation are deferred operational work; no participant portal or routine supervisor-sharing policy is selected.

## Verification Plan

Application evidence demonstrates authorized record retrieval/copy, accepted amendment linkage in subsequent retrieval, and disclosure-accounting fields for disclosures subject to accounting within the accounting window, including retained ordinarily deleted records, and an audit record for each use of these capabilities. Denial evidence covers unauthorized and out-of-scope access and unchanged state after denied amendments. Designated-record-set, disclosure-category, authorization, and interface decisions remain conditions; recovery of the deployed infrastructure does not establish fulfillment of an individual's rights, and this evidence does not establish human rights decisions, response-deadline compliance or HIPAA compliance.

Unresolved verification conditions follow the Open questions.
