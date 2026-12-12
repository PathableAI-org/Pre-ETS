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

## Sources

- Source: [45 CFR 164.312(c), (e)](https://www.ecfr.gov/current/title-45/section-164.312). Reviewed 2026-10-09; applicability follows the shared HIPAA scope linked below.
- Decision: Maintainer PHI-handling assumption supplied 2026-10-09.

## Acceptance criteria

1. The software applies the approved integrity controls, for stored records and for transmissions, to protect ePHI from improper alteration or destruction; operational assessment of addressable specifications is deferred separately.
2. Unauthorized writes leave protected records and their associations unchanged. Interrupted and conflicting writes preserve record and association integrity under the approved write-failure and concurrency outcomes; successful updates and deletion/undo preserve the intended record and associations.

## Open questions

The approved integrity controls and the approved write-failure and concurrency outcomes are not yet decided. Atomicity, concurrency, retry/deduplication, failure outcomes, and integrity verification mechanisms. The responsible
application/persistence and transport owners, with product maintainer review, must define interruption, conflict,
and retry outcomes before delivering the affected writes. This contract does not select universal rollback,
atomicity, or a conflict-resolution strategy.

## Verification Plan

Application/persistence and transmission evidence demonstrates that unauthorized writes leave protected records and associations unchanged, and that interrupted and conflicting writes preserve integrity under the approved write-failure and concurrency outcomes. It also demonstrates preservation of intended record state and associations through successful updates, deletion, and undo. Real adapters are needed for claims about their behavior. The atomicity, concurrency, retry, and failure contracts remain unresolved and must be defined before delivering the affected writes; software evidence does not establish addressable-safeguard assessment.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
