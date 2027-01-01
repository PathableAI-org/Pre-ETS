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

## Acceptance criteria

1. Editing a tenant file needs no container restart and no other operator step for the edit to reach every container
   of the deployment within the bound PREETS-TENANT-004 AC7 sets.
