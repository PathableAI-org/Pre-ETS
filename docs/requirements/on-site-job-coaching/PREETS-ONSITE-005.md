---
id: PREETS-ONSITE-005
classifications:
  - Functional
  - Security
---

# Find and access one’s own records

## Description

A coach's ordinary views must show the coach's previously created, non-deleted on-site service records. Opening an
individual non-deleted record for review must be available to the coach. A user may do any of the following to an
on-site service record only if it is one of the user's own records in the authenticated tenant:

- see it;
- access it;
- mutate it.

## Rationale

Coaches need continuity across visits; deferring team access must not silently grant access to others’ records.

## Sources

- Source: Handoff steps 8–9. Source labels refer to the shared source context linked below.
- Refinement: Maintainer-requested assessment changes (2026-10-09) clarify non-deleted scope and authorization across reads and mutations.
- Product direction: the handoff supplies the proposed product direction.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#701](https://github.com/PathableAI-org/Pre-ETS/pull/701),
  replaces the delivery word "slice" with the outcome, keeps "the user's own records" with its dependence on coach
  ownership recorded under Open questions, classifies this requirement as Security as well, and lists AC5's denied
  operations. No obligation changes.

## Acceptance criteria

1. The coach’s ordinary views show their previously created, non-deleted on-site records, including records without an end time or narratives.
2. Opening an individual non-deleted record shows the coach its participant, coach, service times, and any recorded narratives.
3. Another user’s records are absent from the coach’s ordinary views.
4. A user’s attempt to obtain another user’s record by opening it directly or requesting it through an application access path is denied, even within the same tenant; access to records in another tenant is also denied.
5. Application access paths deny a same-tenant non-owner and a cross-tenant user each of the following operations on a record, including through direct requests that bypass ordinary views:
   - capturing its service end;
   - changing its service times;
   - changing its narratives;
   - deleting it;
   - undoing its deletion.
6. A denied operation does not alter the targeted record’s participant/coach association, times, narratives, or deletion status and does not disclose its contents.

## Open questions

Record-list presentation and navigation are undecided. Supervisor/team visibility and organizational authorization models are deferred; this requirement grants no such access. What makes a record the user’s own depends on the undecided participant-association correction and coach reassignment question recorded in [PREETS-ONSITE-006](PREETS-ONSITE-006.md).

## Verification Plan

Application/HTTP Gherkin evidence demonstrates owner-only discovery and direct access within the authenticated tenant, and denial for same-tenant non-owners and cross-tenant users. It covers reads, end capture, time/narrative changes, deletion, and undo, including bypass of ordinary views. Authorized observations of state after denied mutations establish unchanged associations, values, and deletion status; responses establish no content disclosure. Deleted-record undo denial does not decide owner access outside immediate undo.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [on-site scope, source review, adoption, and delivery gates](../context/on-site-job-coaching.md) qualify this contract.
