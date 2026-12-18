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
tenant data or PHI in a tracked example, fixture, seed or migration would reach all of them, and an auditor relies on
none of it being there. The obligation is a safeguard informed by HIPAA, not a direct regulatory duty.

## Acceptance criteria

1. All of the following tracked content contains no production credentials, production tenant data, or PHI:
   - examples, including environment, configuration and documentation examples;
   - test fixtures;
   - seed data;
   - database migrations.

## Verification Plan

Repository-content assessment must establish that tracked examples, test fixtures, seed data and migrations contain no
production credentials, production tenant data, or PHI. The assessment covers the tracked content at a named revision; it does
not establish the contents of untracked local files or of deployed systems.
