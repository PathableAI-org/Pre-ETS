---
id: PREETS-OPS-012
area: Deployment
---

# Deliver served requests' telemetry when a process stops in an orderly way

## Description

A team shipping a change, and an operator who stops or replaces a running process, rely on an orderly stop losing
nothing an operator needs to see the requests the process has already served. An orderly stop is a stop that whatever
runs the process asks the process to make; a process that is killed or crashes does not make one. When the collector
can be reached, an orderly stop delivers the telemetry of every request the process served before the stop was asked
for, within the telemetry delivery limit. Whether or not the collector can be reached, the process finishes the stop
and reports success within the stop deadline, and only telemetry not yet delivered by then is lost. Requests that
arrive during the stop are outside this expectation.

## Rationale

Every deployment stops the processes it replaces, so an orderly stop happens on every change, and an operator who
later looks into a request served just before a deployment needs its telemetry to be there. If a stop drops that
telemetry, the requests served last before each deployment cannot be seen, and nothing tells the operator that the
gap was caused by the stop. If a stop waits on a collector that cannot be reached, a deployment or a scale-down hangs,
or whatever runs the process reports the stop as a failure and forces it, which is worse than losing the telemetry
that could not be delivered.

[PREETS-OPS-006](PREETS-OPS-006.md) has a team start a new deployment while the one it replaces still runs; this
expectation covers the stop of the deployment it replaces.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning the operations expectations of the
  [historical documents migration spec](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview and
  recorded in that spec's In scope and Out of scope. The maintainer accepted that an orderly stop delivers the
  telemetry of every request served before the stop within a telemetry delivery limit of 3 seconds, that the stop
  finishes and reports success within a stop deadline of 10 seconds even when the collector cannot be reached and only
  the telemetry not yet delivered is lost, that this expectation serves no requirement, and this verification plan.
  The maintainer decided that draining requests that arrive during an orderly stop is out of scope.

## Acceptance criteria

1. When a process makes an orderly stop and the collector can be reached, the telemetry of every request the process
   served before the stop was asked for is delivered to the collector within the telemetry delivery limit of the stop
   being asked for.
2. When a process makes an orderly stop, whether or not the collector can be reached, the process finishes the stop
   and reports success within the stop deadline of the stop being asked for. Telemetry not yet delivered when the stop
   finishes is the only thing an unreachable collector costs the stop.

## Limits

- Telemetry delivery limit: 3 seconds
- Stop deadline: 10 seconds

## Verification Plan

Check in the local verification mode. Requests are served, and then the process is asked to stop in an orderly way,
once with the collector reachable and once with the collector unreachable. Evidence shows that, with the collector
reachable, the telemetry of every request served before the stop reaches the collector within the telemetry delivery
limit, and that, in both runs, the process finishes and reports success within the stop deadline. The check is
one-off, with its result recorded in the pull request that delivers it. Limits: it does not show how a deployed
environment asks a process to stop, and it is not a durable test suite.
