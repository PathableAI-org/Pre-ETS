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

<The operator, on-call, or developer who relies on it, what they see, tell apart, or do, and under which conditions.>

## Rationale

<Why they rely on it and what a break means to them.>

## Sources

- <Optional, links only, as the requirements guide's Requirement format section says; omit when there is none. Follow
  the guide's confidentiality rule.>

## Acceptance criteria

1. <An operator outcome: what they tell apart, see, or do. Name each outcome told apart; name no signal, span,
   attribute, log field, metric, dashboard, tool, or test seam; put no number here.>

## Limits

<Optional. Each named value a criterion uses, such as "- Rollback time: <value>". Omit when no criterion names one.>

## Open questions

<Optional unresolved decisions or source conflicts; omit when absent.>
