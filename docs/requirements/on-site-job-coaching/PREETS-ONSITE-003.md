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
of the others, must be available to its coach:

- purpose of visit;
- observations;
- interventions;
- next steps.

## Rationale

These fields preserve familiar visit-log meaning without adding unsupported mandatory documentation gates.

## Sources

- Source: Handoff step 5; Form, visit-log narrative column headings. Source labels refer to the shared source context linked below.
- Product direction: the handoff supplies the proposed product direction.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#701](https://github.com/PathableAI-org/Pre-ETS/pull/701),
  makes PREETS-ONSITE-006 the one owner of editing each narrative independently; AC3 refers to it. No obligation
  changes.

## Acceptance criteria

1. The record supports separately identifiable free-text values for purpose of visit, observations, interventions, and next steps.
2. Leaving any or all four values empty does not prevent the coach from creating or updating a record.
3. Editing each narrative value independently is available to the coach, as PREETS-ONSITE-006 AC5 sets.
4. A populated narrative is not required to capture service end or retain the record.

## Open questions

The source provider’s mandatory-field expectations remain unvalidated; optionality is the supplied product decision for this requirement. Content limits and failure outcomes are undecided.

## Verification Plan

Application and browser Gherkin/BDD evidence demonstrates independent entry, revision, clearing, and omission of each narrative, including creation and end capture with all narratives empty. Evidence covers the selected content limits and failure outcomes once decided; it does not validate the source provider’s mandatory-field policy.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [on-site scope, source review, adoption, and delivery gates](../context/on-site-job-coaching.md) qualify this contract.
