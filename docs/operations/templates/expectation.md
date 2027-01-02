---
id: PREETS-OPS-<NNN>
area: <Diagnosis, Health, Deployment, Environments, or Recovery>
serves:
  - PREETS-<AREA>-<NNN>
---

# <Human-readable title>

Template only: copy to `<area>/PREETS-OPS-<NNN>.md`, replace placeholders, and remove this notice. One file represents
one coherent contract. Leave out `serves` for a cross-cutting need. Add optional YAML `dependencies` as a list of
hard-prerequisite expectation IDs; a requirement it supports goes under `serves`. Adjust relative links for the
destination. This template allocates no ID and establishes no obligation.

## Description

<One short paragraph: the operator, on-call, or developer who relies on it and what they get, in terms as general as the
title's. State no obligation, condition, exception, definition or limit here.>

## Rationale

<Why they rely on it and what a break means to them.>

## Sources

- <Optional, links only, as the requirements guide's Requirement format section says; omit when there is none. Follow
  the guide's confidentiality rule.>

## Definitions

- <Optional: a term that only this expectation uses, written as a rule, such as "A <thing> must be considered <term> if
  <condition>." A term that another requirement or a spec uses too goes in the glossary instead. A limit goes under
  Limits. Omit when there is none.>

## Acceptance criteria

<The criteria state every obligation, condition and exception of the contract; no other section states one.>

1. <An operator outcome: what they tell apart, see, or do. Name each outcome told apart; name no signal, span,
   attribute, log field, metric, dashboard, tool, or test seam. Use the name of a limit that has one, not its value.>

## Limits

<Optional. The value of each named limit, such as "- Rollback time: <value>". Omit when no criterion names one.>

## Open questions

<Optional unresolved decisions or source conflicts; omit when absent.>
