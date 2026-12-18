---
id: PREETS-ONSITE-004
classifications:
  - Functional
---

# Durable records from creation

## Description

A workflow record that an authorized user created, with its successful updates, must remain retrievable
independently of all of the following in which the record was created or updated:

- the browser;
- the authentication session;
- the application process.

This requirement applies to each workflow that adopts it, including on-site job-coaching service records.
It grants no access beyond the adopting workflow's authorization policy, which for on-site service records is
[PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md). Each adopting workflow defines its field validation
and its handling of unsaved values and pending writes. Undecided items under Open questions do not exempt these records, including incomplete and deleted ones, from the
protections the HIPAA requirements set.

## Rationale

Once a workflow record has been successfully created, incomplete optional values must not make that record temporary.

## Acceptance criteria

1. A successfully created record remains retrievable after reload, browser closure, and a new authenticated session by the same authorized user in the same tenant.
2. That durability applies when the record has incomplete optional workflow values.
3. Successfully updated workflow values remain available after reopening in a new authenticated session.
4. Session expiry or logout does not delete the created record or its successful updates.
5. For workflows adopting durability from creation, no submission, approval, or completed-form transition is required to make the created record durable; later workflow approval rules remain separately defined.
6. Successfully created records and successful updates remain retrievable by an authorized user in the same tenant after a backend restart or equivalent replacement of the application process, including records with incomplete optional workflow values.

## Open questions

Save interaction, save acknowledgement, failure/retry outcomes, and concurrency behavior are undecided. This promise does not establish durability for every unsaved keystroke, autosave, offline operation, or an offline queue. Deletion visibility follows [PREETS-ONSITE-007](PREETS-ONSITE-007.md).

## Verification Plan

Application/persistence evidence demonstrates retrieval of successfully created and updated records, including incomplete records, after browser closure, a fresh authenticated session, and a backend restart or equivalent process replacement. Identity, associations, and recorded values must survive without submission or approval. Real persistence is needed for the process-boundary claim; browser reloads, simulated adapters, and session changes alone do not establish it. This evidence does not establish durability of unsaved input, backup recovery, or disaster tolerance. Evidence is specific to the exercised workflow and its application and persistence boundary; verification in one adopting workflow does not by itself verify another.

Unresolved verification conditions follow the Open questions.
