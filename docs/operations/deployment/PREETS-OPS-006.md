---
id: PREETS-OPS-006
area: Deployment
serves:
  - PREETS-TENANT-004
---

# Start a deployment alongside the one it replaces

## Description

A team shipping a change starts the new deployment while the earlier one still runs. Each container of the deployment
checks three things at each of its own starts, including the start of a container added or restarted later: system
configuration, the startup health checks and the tenant files. The startup health checks are, with telemetry on, that telemetry has
started and its collector answers, and that every other external service the deployment is configured to use, such as
its session store, answers. With telemetry off, neither telemetry nor a collector is checked. A service has answered
only when it accepts a harmless request made with the container's own settings and credentials. One that gives no
answer before its check ends, refuses the credentials, gives an answer that cannot be read or does not accept the
request for any other cause has not answered.

Each start also checks that every tenant file in the configuration directory can be read and is valid tenant
configuration for the release being started. The start fails if any tenant file is unreadable or malformed, if the
configuration directory is not usable or, in static mode, if the static alias has no tenant file. The tenant file check
never contacts a service that a tenant file names, such as an identity provider.

A container's start fails when its system configuration is invalid, when it fails a startup health check or the
tenant file check, or when another part of the start fails. A container whose start fails, whatever the cause, takes no traffic from that start and
does not stop the deployment's other containers from starting or serving. A deployment starts when at least one of its
containers does. A deployment that does not start never takes traffic, and the deployment it would replace keeps
serving. Two deployments running side by side never share cached tenant configuration.

## Rationale

A release can change the schema it parses tenant files with. A schema that cannot parse the files already in use is a
bug in the release, so the new deployment does not start, and the deployment it would replace keeps serving with a
schema that can. A running container is therefore known to have started with a schema that parsed every tenant file. If
a file itself is broken, an earlier release does not help: the file has to be fixed, and until it is, no container that
is restarted or added starts. A static-mode deployment serves one tenant, so without that tenant's file it could answer
nothing but errors.

A new deployment can have different permissions or network access from the one it
replaces, so valid system configuration alone does not show that it can reach the services it needs. A deployment that
can't start must leave the one serving traffic in place. An earlier and a later deployment may parse tenant
configuration differently, so neither may use what the other cached.

[PREETS-OPS-010](../diagnosis/PREETS-OPS-010.md) lets an operator tell what made a start fail; this expectation adds
that a deployment none of whose containers starts leaves the earlier deployment serving.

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
- Decision: Maintainer decision on 2026-12-11 adds that the deployment a failed one would replace keeps serving.
- Decision: Maintainer decisions on 2026-12-22. Starting checks system configuration and the startup health checks,
  which cover telemetry and every external service the deployment is configured to use, and still never tenant files.
  Each container runs them at each of its own starts, and one that fails does not stop the others. A service has
  answered only when it accepts a harmless request, so refused credentials, an unreadable answer and a request not
  accepted for any other cause each fail the check. A deployment that does not start never takes traffic, and the
  deployment it would replace keeps serving. The maintainer decided that this last promise holds only when none of the
  new deployment's containers starts, and left a deployment that starts only some of its containers as an open
  question. This replaces the 2026-12-07 decision that startup validates system configuration only; what that decision
  says of tenant files stands.
- Decision: Maintainer decision on 2026-12-27. A container whose start fails, whatever the cause, takes no
  traffic from that start and does not stop the others. A deployment none of whose containers starts, whatever the
  cause, never takes traffic, and the one it would replace keeps serving.
- Decision: Maintainer decision on 2026-12-27. Each start checks that every tenant file can be read and parses, and fails
  when one does not, when the configuration directory is not usable or, in static mode, when the static alias has no
  tenant file. This replaces what the 2026-12-07 and 2026-12-22
  decisions say of tenant files.

## Acceptance criteria

1. A container starts if all of the following are true: its system configuration is valid; it passes every startup health
   check; it passes the tenant file check; and no other part of its start fails.
2. A deployment none of whose containers starts, whatever the cause, never takes traffic, and the deployment it would
   replace keeps serving.
3. Two deployments running side by side, such as an earlier and a later one, never use configuration the other cached.
4. A container whose start fails, whatever the cause, at its first start or a later one, takes no traffic from that
   start and does not stop the deployment's other containers from starting or serving.
5. A container's start fails if any of the following is true:
   - its system configuration is invalid;
   - it fails a startup health check;
   - any tenant file in its configuration directory is unreadable, or is malformed for the release being started;
   - its configuration directory is not usable;
   - it runs in static mode and the static alias has no tenant file.

## Verification Plan

Startup check in the local verification mode must show that a container whose tenant files are all valid starts when its
system configuration is valid and its startup health checks pass; that each of the following prevents a container from
starting: invalid system configuration, a session store that cannot be reached, with telemetry on, a collector that
cannot be reached from the start, one malformed tenant file among valid ones, one unreadable tenant file among valid
ones, a configuration directory that does not exist and, in static mode, a static alias with no tenant file; and that a container of a deployment keeps
serving while another, added to it later, fails its start. A deployed-environment check must show that a deployment
that fails to start, once for invalid system configuration, once for a failed startup health check and once
for a malformed tenant file in every container, leaves the earlier deployment serving, and that two deployments running side by side with different
configuration for one alias each serve their own. The deployed check covers the aliases and the deployment environment
it exercises; a local startup check does not show how a deployed environment replaces one deployment with another.
Telemetry that fails to start for a cause other than its collector, a service that refuses the deployment's
credentials, gives an answer that cannot be read or does not accept the request for another cause, a start that fails
for a cause other than its system configuration, a startup health check or the tenant file check, and a container that fails when it is
restarted, are not staged.

## Open questions

- Whether the earlier deployment keeps serving when only some of the new deployment's containers start. It is left
  open until a deployment platform is chosen.
