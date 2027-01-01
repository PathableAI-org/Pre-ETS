---
id: PREETS-OPS-012
area: Deployment
---

# Deliver served requests' telemetry when a process stops in an orderly way

## Description

A team shipping a change, and an operator who stops or replaces a running process, rely on an orderly stop losing none
of the telemetry of the requests the process has already served. An orderly stop is a stop that whatever runs the
process asks the process to make; a process that is killed or crashes does not make one. Telemetry here means every kind
the process records for a request.

The collector must be considered available for an orderly stop if all of the following are true:

- throughout the telemetry delivery limit, counted from the stop being asked for, it would accept all the telemetry the
  process sends it;
- it would accept, before that limit is over, telemetry sent to it at the moment the stop is asked for.

When the process sends its telemetry, or whether it sends any, does not change whether the collector is available.

Any other collector is not available for that stop, such as one that cannot be connected to, that refuses some or all of
the telemetry, that takes a connection and never replies, that replies too slowly, or that is lost or comes back within
that limit.

If the collector is available for an orderly stop, that stop delivers, within the telemetry delivery limit, the
telemetry the process still holds of every request it finished serving before the stop was asked for. Whether or not the
collector is available for the stop, the process finishes it and reports success within the stop deadline, and only
telemetry not yet delivered by then is lost. The telemetry and outcome of requests still being served when the stop is
asked for, and of requests that arrive during the stop, are outside this expectation; the stop deadline still applies to
every orderly stop.

## Rationale

Every deployment stops the processes it replaces, so an orderly stop happens on every change, and an operator who
later looks into a request served just before a deployment needs its telemetry to be there. If a stop drops that
telemetry, the requests served last before each deployment cannot be seen, and nothing tells the operator that the
gap was caused by the stop. If a stop waits on a collector that is not available for it, a deployment or a scale-down
hangs, or whatever runs the process reports the stop as a failure and forces it, which is worse than losing the
telemetry that could not be delivered.

[PREETS-OPS-006](PREETS-OPS-006.md) has a team start a new deployment while the one it replaces still runs; this
expectation covers the stop of the deployment it replaces. [PREETS-OPS-010](../diagnosis/PREETS-OPS-010.md) lets an
operator tell that telemetry cannot reach its collector while the application keeps serving; telemetry lost during
such an outage, before the stop is asked for, is not lost by the stop.

## Acceptance criteria

1. When a process makes an orderly stop, if the collector is available for that stop, the telemetry the process still
   holds, when the stop is asked for, of every request it finished serving before then is delivered to the collector
   within the telemetry delivery limit of the stop being asked for.
2. When a process makes an orderly stop, whether or not the collector is available for that stop, the process finishes
   the stop and reports success within the stop deadline of the stop being asked for.

## Limits

- Telemetry delivery limit: 3 seconds
- Stop deadline: 10 seconds
