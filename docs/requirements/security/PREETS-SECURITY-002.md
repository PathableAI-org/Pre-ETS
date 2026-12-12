---
id: PREETS-SECURITY-002
classifications:
  - Security
---

# Keep production credentials and protected data out of tracked examples, fixtures, seed data and migrations

## Owner / responsible boundary

Repository-tracked examples, test fixtures, seed data and database migrations

## Description

Tracked repository content must not contain production credentials, production tenant data or protected health
information (PHI) if it is any of the following:

- examples, including environment, configuration and documentation examples;
- test fixtures;
- seed data;
- database migrations.

Tracked content of those kinds must not give a person with read access to the repository a production credential,
production tenant data or PHI.

## Rationale

A repository is copied to every developer machine, CI runner and agent environment. A production credential, production
tenant data or PHI in a tracked example, fixture, seed or migration would reach all of them.

## Sources

- Repository decision: [Local Postgres migrations PR #113](https://github.com/PathableAI-org/Pre-ETS/pull/113), merged
  into main, established that tracked examples and migrations contain no production credentials, client records, or
  PHI, as acceptance criterion 6 of PREETS-INFRA-002.
- Decision: Maintainer decision on 2026-12-11 retires PREETS-INFRA-002 and keeps this obligation as its own
  requirement, because it answers to an auditor rather than only to developers. The same decision widens it from that
  criterion's examples and migrations to every tracked example, test fixture, seed data and migration, and records it
  as a safeguard informed by HIPAA, not a direct regulatory duty, so it is classified Security only.
- Decision: Maintainer decision on 2026-12-12, in review of [#700](https://github.com/PathableAI-org/Pre-ETS/pull/700),
  names production tenant data in place of client records, as clearer wording of the same obligation.

## Acceptance criteria

1. All of the following tracked content contains no production credentials, production tenant data, or PHI:
   - examples, including environment, configuration and documentation examples;
   - test fixtures;
   - seed data;
   - database migrations.

## Related requirements

- Replaces and widens acceptance criterion 6 of [PREETS-INFRA-002](../deprecated/infrastructure/PREETS-INFRA-002.md).

## Verification Plan

Repository-content assessment must establish that tracked examples, test fixtures, seed data and migrations contain no
production credentials, production tenant data, or PHI. The assessment covers the tracked content at a named revision; it does
not establish the contents of untracked local files or of deployed systems.
