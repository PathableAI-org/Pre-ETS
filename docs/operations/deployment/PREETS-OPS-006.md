---
id: PREETS-OPS-006
area: Deployment
serves:
  - PREETS-TENANT-004
---

# Start a deployment alongside the one it replaces

## Description

A team shipping a change starts the new deployment while the earlier one still runs. Starting checks only system
configuration, never tenant files, so a missing or broken tenant file never prevents a deployment from starting. A
deployment whose system configuration fails to parse never takes traffic, and the deployment it would replace keeps
serving. Two deployments running side by side never share cached tenant configuration.

## Rationale

A deployment must be able to start whatever the state of the tenant files, because a tenant file is a problem for one
tenant, not a reason to stop shipping. A deployment that can't start must leave the one serving traffic in place. An
earlier and a later deployment may parse tenant configuration differently, so neither may use what the other cached.

## Sources

- Decision: Maintainer decisions on 2026-12-07, made while specifying tenant resolution, tracked in
  [#644](https://github.com/PathableAI-org/Pre-ETS/issues/644) and recorded with
  [PREETS-TENANT-004](../../requirements/tenant/PREETS-TENANT-004.md): startup validates system configuration only, so
  that a deployment can start alongside an earlier one whatever the state of the tenant files.
- Decision: Maintainer decisions on 2026-12-08, made while specifying tenant configuration caching and recorded with
  PREETS-TENANT-004, give each deployment its own configuration cache.
- Decision: Maintainer direction on 2026-12-11 moved these obligations here from PREETS-TENANT-004, unchanged in
  meaning, because only the team shipping a change notices them.
- Decision: Maintainer decision on 2026-12-11 adds that the deployment a failed one would replace keeps serving. Before
  it, only the design narrative of the [request pipeline](../../spec/pipeline.md) stated this; no requirement did.

## Acceptance criteria

1. A deployment with valid system configuration starts whatever its tenant files hold, including when a selected
   tenant file is missing, unreadable or malformed.
2. A tenant configuration cache lifetime that is not a positive duration is system configuration that fails to parse.
   A deployment that does not start because its system configuration fails to parse never takes traffic, and the
   deployment it would replace keeps serving.
3. Two deployments running side by side, such as an earlier and a later one, never use configuration the other cached.

## Verification Plan

Startup check in the local verification mode must show that a deployment with missing, unreadable or malformed tenant
files still starts, and that invalid system configuration, including an invalid cache lifetime, prevents startup. A
deployed-environment check must show that a deployment that fails to start leaves the earlier deployment serving, and
that two deployments running side by side with different configuration for one alias each serve their own. The
deployed check covers the aliases and the deployment environment it exercises; a local startup check does not show how
a deployed environment replaces one deployment with another.
