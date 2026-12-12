---
id: PREETS-ONSITE-001
classifications:
  - Functional
---

# Create a participant-associated record

## Description

Starting an on-site job-coaching service record for the participant receiving the service must be available to a
coach. A started record must capture all of the following:

- the participant receiving the service, as its participant;
- the authenticated user who started it, as the coach;
- the time it was started, as the service start.

## Rationale

Starting with known identity and time reduces paperwork before documenting the visit.

## Sources

- Source: Handoff steps 1–2; Form, consumer information and visit-log date/coach/start fields. Source labels refer to the shared source context linked below.
- Product direction: the handoff supplies the proposed product direction.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#701](https://github.com/PathableAI-org/Pre-ETS/pull/701),
  defers an outcome for a start request with no identified participant until the participant-association decision.

## Acceptance criteria

1. A coach who asks to start an on-site record for the participant receiving the service gets a record that identifies that participant.
2. Starting the record captures the current authenticated user as coach and the current date/time as the service start without requiring manual coach or start-time entry.
3. The absence of an end time and of all four narrative values does not prevent the coach from creating a record.

## Open questions

Participant source and association interaction are unresolved; multiple participants and on-behalf-of creation remain discovery questions. The outcome of a start request with no identified participant waits for the participant-association decision.

## Verification Plan

Application Gherkin/BDD evidence demonstrates participant-associated creation, automatic capture of the authenticated coach and current start time, and creation without an end time or narratives. The claim is bounded by the participant-source and association decisions in Open questions; it does not establish participant-management integration beyond the selected scope.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [on-site scope, source review, adoption, and delivery gates](../context/on-site-job-coaching.md) qualify this contract.
