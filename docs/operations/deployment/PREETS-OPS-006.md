---
id: PREETS-OPS-006
area: Deployment
serves:
  - PREETS-TENANT-004
---

# Start a deployment alongside the one it replaces

## Description

A team shipping a change starts the new deployment while the earlier one still runs. Starting checks two things: system
configuration, and the startup health checks. A startup health check asks whether one external service the deployment
is configured to use, such as its session store or its collector, answers when the deployment starts. A service that
refuses the deployment's credentials has not answered. Starting never checks tenant files, so a missing or broken
tenant file never prevents a deployment from starting. A deployment whose system configuration fails to parse, or that
fails a startup health check, never takes traffic, and the deployment it would replace keeps serving. Two deployments
running side by side never share cached tenant configuration.

## Rationale

A deployment must be able to start whatever the state of the tenant files, because a tenant file is a problem for one
tenant, not a reason to stop shipping. A new deployment can have different permissions or network access from the one it
replaces, so valid system configuration alone does not show that it can reach the services it needs. A deployment that
can't start must leave the one serving traffic in place. An earlier and a later deployment may parse tenant
configuration differently, so neither may use what the other cached.

[PREETS-OPS-011](../health/PREETS-OPS-011.md) has a container whose session store cannot answer at its start fail that
start, and [PREETS-OPS-010](../diagnosis/PREETS-OPS-010.md) lets an operator tell why a start failed; this expectation
adds that a failed start leaves the earlier deployment serving.

## Sources

- Decision: Maintainer decisions on 2026-12-07, made while specifying tenant resolution, tracked in
  [#644](https://github.com/PathableAI-org/Pre-ETS/issues/644) for
  [PREETS-TENANT-004](../../requirements/tenant/PREETS-TENANT-004.md): startup validates system configuration only
  (replaced on 2026-12-22, below), so that a deployment can start alongside an earlier one whatever the state of the
  tenant files.
- Decision: Maintainer decisions on 2026-12-08, made while specifying tenant configuration caching for
  PREETS-TENANT-004, give each deployment its own configuration cache.
- Decision: Maintainer direction on 2026-12-11 moved these obligations here from PREETS-TENANT-004, unchanged in
  meaning, because only the team shipping a change notices them.
- Decision: Maintainer decision on 2026-12-11 adds that the deployment a failed one would replace keeps serving. Before
  it, only the design narrative of the [request pipeline](../../spec/request/pipeline.md) stated this; no requirement
  did.
- Decision: Maintainer decisions on 2026-12-22. Starting checks system configuration and the startup health checks, one
  for every external service the deployment is configured to use, and still never tenant files. A deployment that fails
  a startup health check never takes traffic, and the deployment it would replace keeps serving. This replaces the
  2026-12-07 decision that startup validates system configuration only; what that decision says of tenant files stands.

## Acceptance criteria

1. A deployment whose system configuration is valid and whose startup health checks all pass starts whatever its tenant
   files hold, including when a selected tenant file is missing, unreadable or malformed.
2. A deployment that does not start, because its system configuration fails to parse or because it fails a startup
   health check, never takes traffic, and the deployment it would replace keeps serving.
3. Two deployments running side by side, such as an earlier and a later one, never use configuration the other cached.

## Verification Plan

Startup check in the local verification mode must show that a deployment with missing, unreadable or malformed tenant
files still starts when its system configuration is valid and its startup health checks pass, and that each of the
following prevents startup: invalid system configuration, a session store that cannot be reached, and, with telemetry
on, a collector that cannot be reached from the start. A deployed-environment check must show that a deployment that
fails to start, once for invalid system configuration and once for a failed startup health check, leaves the earlier
deployment serving, and that two deployments running side by side with different configuration for one alias each serve
their own. The deployed check covers the aliases and the deployment environment it exercises; a local startup check
does not show how a deployed environment replaces one deployment with another. A service that answers but refuses the
deployment's credentials is not staged.
