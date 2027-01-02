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
Write and review the Description, each definition and each criterion as the guide's Writing rules section says: no test
seam, and no implementation detail beyond an explicitly approved design constraint.
Keep only the optional sections the guide's Requirement format section allows, and remove the ones that do not apply.
Fill the Description, Definitions, criteria, Rationale, Sources and Open questions as that section says.
It allows no Delivery references, Implementation dependencies, Observability or Verification Plan section.

## Description

<One short paragraph: who relies on the contract and what they get, in terms as general as the title's. State no
obligation, condition, exception, definition or limit here.>

## Rationale

<Why the obligation exists and what failure means to its consumer.>

## Sources

- <Optional, links only, as the guide's Requirement format section says; omit when there is none. Follow the guide's
  confidentiality rule.>

## Definitions

- <Optional: a term or a limit that only this requirement uses, written as a rule, such as "A <thing> must be
  considered <term> if <condition>." A term that another requirement or a spec uses too goes in the glossary instead.
  Omit when there is none.>

## Acceptance criteria

<The criteria state every obligation, condition and exception of the contract; no other section states one.>

1. <An externally meaningful outcome under named conditions.>
2. <A failure or boundary outcome.>
3. <When several conditions apply: an outcome that holds if all of the following are true:>
   - <named condition>
   - <named condition>

## Open questions

<Optional: unresolved decisions or source conflicts; omit when absent.>

## Owner / responsible boundary

<Optional: the role or boundary responsible for this contract; omit when absent. It may sit anywhere after the title.>

## Design constraints

<Optional: a design choice a person explicitly approved, and the approval; omit when absent.>
