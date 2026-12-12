---
id: PREETS-ONSITE-001
classifications:
  - Functional
---

# Create a participant-associated record

## Description

A coach starts an on-site job-coaching service record associated with the participant receiving the service. The record captures the current authenticated user as the coach and the current time as the service start.

## Rationale

Starting with known identity and time reduces paperwork before documenting the visit.

## Sources

- Source: Handoff steps 1–2; Form, consumer information and visit-log date/coach/start fields. Source labels refer to the shared source context linked below.
- Product direction: the handoff supplies the proposed product direction.

## Acceptance criteria

1. A coach who asks to start an on-site record for the participant receiving the service gets a record that identifies that participant.
2. Starting the record captures the current authenticated user as coach and the current date/time as the service start without requiring manual coach or start-time entry.
3. The absence of an end time and of all four narrative values does not prevent the coach from creating a record.

## Open questions

Participant source and association interaction are unresolved; multiple participants and on-behalf-of creation remain discovery questions.

## Verification Plan

Application Gherkin/BDD evidence demonstrates participant-associated creation, automatic capture of the authenticated coach and current start time, and creation without an end time or narratives. The evidence depends on the participant-source and association decisions, which are unresolved; it does not establish participant-management integration beyond the selected scope.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [on-site scope, source review, adoption, and delivery gates](../context/on-site-job-coaching.md) qualify this contract.
