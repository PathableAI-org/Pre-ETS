---
id: PREETS-OPS-005
area: Deployment
serves:
  - PREETS-TENANT-004
---

# Change a tenant's configuration without a restart

## Description

An operator changes a tenant's configuration by editing its tenant file, without restarting any container or taking
any other step. The edit reaches every container of the deployment within the tenant configuration cache lifetime
that PREETS-TENANT-004 bounds.

## Rationale

Operators must be able to change a tenant's configuration without restarting the deployment. A single tenant's change
should not need a restart or a deployment step, which would tie routine tenant changes to the release process.

## Sources

- Decision: Maintainer decisions on 2026-12-08, made while specifying tenant configuration caching and recorded with
  [PREETS-TENANT-004](../../requirements/tenant/PREETS-TENANT-004.md), allow edits to tenant files without a restart.
  Maintainer direction on 2026-12-11 moved this obligation here from PREETS-TENANT-004, unchanged in meaning, because
  only operators notice it. On review the same day, the maintainer kept the cache lifetime bound in PREETS-TENANT-004.

## Acceptance criteria

1. Editing a tenant file needs no container restart and no other operator step for the edit to reach every container
   of the deployment within the bound PREETS-TENANT-004 AC7 sets.

## Verification Plan

Running-application check in the local verification mode, with a short cache lifetime and more than one container,
must show that an edit takes effect on every container after the lifetime with no restart and no other operator step.
Expected configuration must be independent of the application response. A local run with several containers does not
show that a deployed environment shares its cache across containers in the same way.
