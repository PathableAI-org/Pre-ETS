---
id: PREETS-ONSITE-003
classifications:
  - Functional
dependencies:
  - PREETS-ONSITE-006
---

# Optional visit narratives

## Description

Documenting each of the following on an on-site service record, as a free-text value that is optional and independent
of the others, must be available to a coach:

- purpose of visit;
- observations;
- interventions;
- next steps.

This requirement does not require the record to replicate the paper form's layout or structure.

## Rationale

These fields preserve familiar visit-log meaning without adding unsupported mandatory documentation gates.

## Acceptance criteria

1. The record supports separately identifiable free-text values for purpose of visit, observations, interventions, and next steps.
2. Leaving any or all four values empty does not prevent the coach from creating or updating a record.
3. Editing each narrative value independently is available to the coach, as [PREETS-ONSITE-006](PREETS-ONSITE-006.md) AC5 sets.
4. A populated narrative is not required to capture service end or retain the record.

## Open questions

Which forms and fields are current and mandatory for the source provider is unvalidated; optionality is the product decision for this requirement, not a claim of compliance with every paper-reporting obligation. Content limits and failure outcomes are undecided.

## Verification Plan

Application and browser Gherkin/BDD evidence demonstrates independent entry, revision, clearing, and omission of each narrative, including creation and end capture with all narratives empty. Evidence covers the selected content limits and failure outcomes once decided; it does not validate the source provider’s mandatory-field policy.

Unresolved verification conditions follow the Open questions.
