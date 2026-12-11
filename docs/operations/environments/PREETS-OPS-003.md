---
id: PREETS-OPS-003
area: Environments
---

# Reproduce the local backend data store and its migrations

## Description

A developer setting up the backend on their own machine can start a machine-local backend data store from
repository-owned configuration and locally generated passwords, and can then apply the backend's ordered schema
migrations as a separate, explicit step. Repeating that step never reapplies a migration that already succeeded. The
developer runs the application processes on their own machine; the repository's local services supply only the
external services those processes use.

## Rationale

Shared, repository-owned configuration and migrations make local database setup repeatable, without sharing a running
developer database or installing the data store or migration tools on the developer's machine.

## Sources

- Repository decision: [Local Postgres migrations PR #113](https://github.com/PathableAI-org/Pre-ETS/pull/113), merged
  into main, established this obligation as
  [PREETS-INFRA-002](../../requirements/deprecated/infrastructure/PREETS-INFRA-002.md).
- Decision: Maintainer decision on 2026-12-11 retires PREETS-INFRA-002, a local setup workflow that only developers
  notice, in favor of this expectation. Its criteria 1 to 5 and its design constraints on explicit migration and
  applications on the host moved here unchanged in meaning.

## Acceptance criteria

1. A developer with the repository's local service tooling and generated, nonempty local passwords can start a healthy
   local data store from the repository; a blank password stops setup before any service starts.
2. The local data store is reachable only from the developer's own machine, and its data survives ordinary recreation
   of the service.
3. A developer can inspect, apply and validate the backend's ordered migrations with the repository's migration
   service.
4. A second migration run reports the schema as current without reapplying migrations that succeeded.
5. Removing the local data store's storage and rerunning the documented steps reconstructs the migrated schema.
6. Migrations apply only when the developer runs the migration step; starting the local data store never applies them.
7. Application processes run on the developer's machine, outside the repository's local services, which supply only
   the external services the processes use.

## Verification Plan

Manual local-environment check and configuration assessment must establish the password prerequisites, reachability
from the developer's machine only, healthy start of the local data store, persistence across ordinary recreation,
a schema left unmigrated by starting the data store, explicit ordered migration, non-reapplication of successful migrations, reconstruction from empty storage, and local services that supply only the external services while the application
processes run on the developer's machine.
Evidence must identify its local platform, revision, observed outcomes and limitations. It establishes the exercised
local environment, not production durability, deployed behavior, application persistence or approval of a domain
schema.
