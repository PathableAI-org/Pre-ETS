---
id: PREETS-SECURITY-002
classifications:
  - Security
---

# Keep production credentials and protected data out of tracked examples and migrations

**Owner / responsible boundary:** Repository-tracked examples and database migrations

## Description

The examples and database migrations tracked in the repository must contain no production credentials, client
records, or protected health information (PHI). Anyone who can read the repository must not obtain a production
credential, a client record, or PHI from them.

## Rationale

A repository is copied to every developer machine, CI runner and agent environment. A production credential, client
record or PHI in a tracked example or migration would reach all of them.

## Sources

- Repository decision: [Local Postgres migrations PR #113](https://github.com/PathableAI-org/Pre-ETS/pull/113), merged
  into main, established this obligation as acceptance criterion 6 of PREETS-INFRA-002.
- Decision: Maintainer decision on 2026-12-11 retires PREETS-INFRA-002 and keeps this obligation as its own
  requirement, unchanged in meaning, because it answers to an auditor rather than only to developers.

## Acceptance criteria

1. Tracked examples and migrations contain no production credentials, client records, or PHI.

## Related requirements

- Replaces acceptance criterion 6 of [PREETS-INFRA-002](../deprecated/infrastructure/PREETS-INFRA-002.md).

## Verification Plan

Repository-content assessment must establish that tracked examples and migrations contain no production credentials,
client records, or PHI. The assessment covers the tracked content at a named revision; it does not establish the
contents of untracked local files or of deployed systems.

## Open questions

- Which tracked content counts as an example beyond the local setup examples this obligation came from, such as
  environment examples, test fixtures and documentation examples.
- Whether this is a direct HIPAA duty or a product decision informed by HIPAA, and so whether it also takes the
  Regulatory classification.
