---
id: PREETS-<AREA>-<NNN>
classifications:
  - <Functional, Security, Regulatory, Contractual, or Product>
---

# <Human-readable title>

Template only: copy to `<domain>/PREETS-<AREA>-<NNN>.md`, replace placeholders, and remove this notice.
One file represents one coherent contract. Add optional YAML `dependencies` as a list of hard-prerequisite IDs.
Adjust relative links for the destination. This template allocates no ID and establishes no obligation.
An operator need is an operations expectation, never a section here; see the guide's Operator needs section.
Write and review the Description and each criterion as the guide's Writing rules section says: no test seam, no
implementation detail beyond an explicitly approved design constraint, and every threshold or condition a named term.
Keep only the optional sections the guide's Requirement format section allows, and remove the ones that do not apply.
Fill the Description, criteria, Rationale and Sources as that section says.
It allows no Delivery references, Implementation dependencies or Observability section.

## Owner / responsible boundary

<Optional: the role or boundary responsible for this contract.>

## Description

<Actor or consumer, expected behavior, relevant conditions, scope, and success/failure outcomes.>

## Rationale

<Why the obligation exists and what failure means to its consumer.>

## Sources

- <Optional, links only, as the guide's Requirement format section says; omit when there is none. Follow the guide's
  confidentiality rule.>

## Acceptance criteria

1. <An externally meaningful outcome under named conditions.>
2. <Relevant failure or boundary outcome supported by the source.>
3. <When several conditions apply: an outcome that holds if all of the following are true:>
   - <named condition>
   - <named condition>

## Verification Plan

<What must be demonstrated, expected external evidence category, intended claim, known assumptions/limits,
and unresolved verification questions. Do not write test steps or internal
module-testing strategies. For an explicit human exception, record the decision and human-provided reason.>

## Design constraints

<Optional: a design choice a person explicitly approved, and the approval; omit when absent.>

## Open questions

<Optional unresolved decisions or source conflicts; omit when absent.>

## Related requirements

<Optional: links to related requirements that are not hard prerequisites, including a retired one this replaces.>

## Shared context

<Optional: a link to the `context/` file whose scope, shared limits and verification context apply to this contract.>
