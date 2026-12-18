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

Associating a record with its participant does not require an organization to replace its participant-management
processes. This requirement promises no participant registry, enrollment, intake, or replacement of an existing
participant system.

## Rationale

Starting with known identity and time reduces paperwork before documenting the visit.

## Acceptance criteria

1. A coach who asks to start an on-site record for the participant receiving the service gets a record that identifies that participant.
2. Starting the record captures the current authenticated user as coach and the current date/time as the service start without requiring manual coach or start-time entry.
3. The absence of an end time and of all four narrative values does not prevent the coach from creating a record.

## Open questions

Which source owns participant information, and the minimal interaction that associates a record with the correct participant without replacing participant management, are unresolved and are decided before record creation is delivered. Whether one record can involve multiple participants is a discovery question; this requirement covers a single participant without asserting that multiple participants are prohibited. Whether a coach can create a record on behalf of another coach, coach reassignment, and any distinction between a record's creator and its service provider are discovery questions. The outcome of a start request with no identified participant waits for the participant-association decision.

Service records replace visit-log entry only. Replacing the whole paper progress report needs separately scoped requirements for employment and report context, monthly intervention planning and support fading, visit duration and total hours, report generation, and coach and supervisor attestation; these requirements do not establish it.

## Verification Plan

Application Gherkin/BDD evidence demonstrates participant-associated creation, automatic capture of the authenticated coach and current start time, and creation without an end time or narratives. The claim is bounded by the participant-source and association decisions in Open questions; it does not establish participant-management integration beyond the selected scope.

Unresolved verification conditions follow the Open questions.
