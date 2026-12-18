---
id: PREETS-HIPAA-005
classifications:
  - Regulatory
---

# Protect record and transmission integrity

## Owner / responsible boundary

Application/persistence and transport owners

## Description

ePHI must be protected from improper alteration or destruction, including during transmission.

## Rationale

HIPAA's integrity standard requires protecting ePHI from improper alteration or destruction, and its transmission security standard requires guarding ePHI transmitted over a network, with integrity controls for transmissions as an addressable specification. This contract states the software outcomes the product chose to serve those standards. Coaches, participants and auditors rely on a stored record being the record that was entered; a failure leaves a service record silently wrong, lost, or detached from its associations.

An addressable specification, under 45 CFR 164.306(d), is implemented when an assessment finds it reasonable and
appropriate; otherwise the reason is documented and an equivalent alternative is implemented when reasonable and
appropriate. Addressable does not mean optional. These obligations are regulatory requirements: they serve those standards, a direct regulatory duty wherever HIPAA applies to a deployment, as a covered entity or business associate, and to the data concerned, which is assessed apart from this requirement; for the rest of the data the product handles as PHI, they are a product decision informed by the regulation. Each criterion translates them into a software outcome; the regulation does not prescribe each outcome.

## Sources

- [HIPAA Security Rule, 45 CFR 164.312(c) and (e): integrity and transmission security](https://www.ecfr.gov/current/title-45/section-164.312)
- [HIPAA Security Rule, 45 CFR 164.306(d): required and addressable implementation specifications](https://www.ecfr.gov/current/title-45/section-164.306)

## Acceptance criteria

1. The software applies the approved integrity controls, for stored records and for transmissions, to protect ePHI from improper alteration or destruction.
2. Unauthorized writes leave protected records and their associations unchanged. Interrupted and conflicting writes preserve record and association integrity under the approved write-failure and concurrency outcomes; successful updates and deletion/undo preserve the intended record and associations.

## Open questions

The approved integrity controls and the approved write-failure and concurrency outcomes are not yet decided. Atomicity, concurrency, retry/deduplication, failure outcomes, and integrity verification mechanisms. This contract does not select universal rollback,
atomicity, or a conflict-resolution strategy.

## Verification Plan

Application/persistence and transmission evidence demonstrates that unauthorized writes leave protected records and associations unchanged, and that interrupted and conflicting writes preserve integrity under the approved write-failure and concurrency outcomes. It also demonstrates preservation of intended record state and associations through successful updates, deletion, and undo. Real adapters are needed for claims about their behavior. The atomicity, concurrency, retry, and failure contracts remain unresolved. Operational assessment of addressable specifications is deferred separately, and software evidence establishes neither it nor HIPAA compliance.

Unresolved verification conditions follow the Open questions.
