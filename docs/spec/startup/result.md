---
title: Startup result
---

# Startup result: how a container's start ends, and what a completed one gives

A start takes the [system configuration](system_configuration.md) a deployment is given and either completes or fails.
The run is one container's: each container of a deployment starts on its own, as the
[startup pipeline](pipeline.md#each-containers-start) says. A completed start gives a **result**: the valid system
configuration it started with, and the values that configuration gives each setting a stage uses. A failed start gives
none. This file says which **outcome** a start has and what a failed one names, in startup's own words and without
naming any request; the [startup pipeline](pipeline.md) orders the stages.

How a request phase takes what a result gives is not here. The [phase boundary](../system/start.md) opens this file and
the request phase's environment and holds that hand-over, so this file opens only files under `startup/`. Each claim's
sentence is in the [claim map](README.md#container-start-claims).

## What the model holds

A start has a system configuration and meets a world the model leaves free: what each external service would reply if
the start checked it, and whether a part of telemetry other than the collector fails to start. Every reply and every
broken part is possible, so no claim here rests on a service that always answers.

From those, a start's course follows. Telemetry comes first, and **telemetry is ready** when it is off, or when it has
started and its collector accepted the start's span. The other configured services are checked only once telemetry is
ready, and then all of them are, whatever each replies.

```alloy
module startup/result
open startup/system_configuration
open startup/health_checks
open startup/telemetry
open startup/session_store

sig Start {
  configuration: one SystemConfiguration,
  reply: ExternalService -> one Reply
}
-- the starts in which a part of telemetry other than its collector cannot start
sig TelemetryPartFails in Start {}

pred telemetryStarts[s: Start] {
  valid[s.configuration] and telemetryOn[s.configuration] and s not in TelemetryPartFails
}

pred telemetryReady[s: Start] {
  valid[s.configuration]
  telemetryOn[s.configuration] implies (telemetryStarts[s] and s.reply[CollectorService] = Accepted)
}

fun checkedServices[s: Start]: set ExternalService {
  { v: configuredServices[s.configuration] | v = CollectorService implies telemetryStarts[s] else telemetryReady[s] }
}

-- what a failed start names: each service whose check failed, with its reason
fun failedChecks[s: Start]: ExternalService -> FailureReason { checkedServices[s] <: s.reply :> FailureReason }

abstract sig Outcome {}
one sig Completed, InvalidSystemConfiguration, TelemetryFailedToStart, ServiceDidNotAnswer extends Outcome {}

fun outcome[s: Start]: one Outcome {
  not valid[s.configuration] => InvalidSystemConfiguration
  else (telemetryOn[s.configuration] and s in TelemetryPartFails) => TelemetryFailedToStart
  else some failedChecks[s] => ServiceDidNotAnswer
  else Completed
}

sig Result { start: one Start }

-- kept by Start deployment, which runs only once every earlier stage has passed
fact aResultIsOfACompletedStart { all r: Result | outcome[r.start] = Completed }

fun startedWith[r: Result]: one SystemConfiguration { r.start.configuration }
fun givenValue[r: Result, s: Setting]: lone univ { startedWith[r].given[s] }
```

| Outcome                      | What the failed start names                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| Completed                    |                                                                                      |
| Invalid system configuration | Every setting that makes it invalid, and no value (SPEC-CONFIG-006, SPEC-CONFIG-010) |
| Telemetry failed to start    | The part of telemetry that failed                                                    |
| Service did not answer       | Each service whose check failed, with its reason (SPEC-START-004, SPEC-START-006)    |

## Claims

SPEC-START-002: a result exists only for a start whose every check passed. The check reads the services from the system
configuration and their replies from the world, not from which services the start checked, so a start that skipped a
configured service, or completed whatever one replied, fails it. A deployment that took traffic without a service it is
configured to use would fail requests, or serve unobserved, where the deployment it replaces does not.

```alloy
-- SPEC-START-002
check everyConfiguredServiceAcceptedBeforeAResult {
  all r: Result, v: configuredServices[startedWith[r]] | r.start.reply[v] = Accepted
  all r: Result | telemetryOn[startedWith[r]] implies r.start not in TelemetryPartFails
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-003: with telemetry off, a start never waits on telemetry, so a developer or a test runs Pre-ETS with no
collector. A start that asked the collector anyway, or needed telemetry's parts to start, fails this check.

```alloy
-- SPEC-START-003
check telemetryOffNeverFailsAStart {
  all s: Start | (valid[s.configuration] and telemetryOff[s.configuration]
      and all v: configuredServices[s.configuration] - CollectorService | s.reply[v] = Accepted)
    implies (outcome[s] = Completed and CollectorService not in checkedServices[s])
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-004: a start that a service made fail tells its operator which service to look at. A service that was not
checked is never named, because nothing is known of it: when the collector fails, the start stops there and names the
collector alone. A start that fails on its system configuration or on a part of telemetry stops before any service
matters, so it names none. The last line holds that each failed start modeled here has a cause it can name.

```alloy
-- SPEC-START-004
check aFailedStartNamesOnlyServicesThatFailed {
  all s: Start | failedChecks[s].FailureReason in { v: configuredServices[s.configuration] | s.reply[v] != Accepted }
  all s: Start | (telemetryStarts[s] and s.reply[CollectorService] != Accepted) implies
    failedChecks[s].FailureReason = CollectorService
  all s: Start | outcome[s] in InvalidSystemConfiguration + TelemetryFailedToStart implies no failedChecks[s]
  all s: Start | (valid[s.configuration] and outcome[s] != Completed and no failedChecks[s]) implies
    (telemetryOn[s.configuration] and s in TelemetryPartFails)
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-006: once telemetry is ready, an operator sees every service that failed in one start, not one for each
failed start. A start that stopped at the first service that failed breaks this rule. Operators would notice that every
failure is reported at once. It is kept free to change, not promised, because a later check may only make sense once
another has passed.

```alloy
-- SPEC-START-006
check aFailedStartNamesEveryServiceThatFailed {
  all s: Start | telemetryReady[s] implies
    { v: configuredServices[s.configuration] | s.reply[v] != Accepted } in failedChecks[s].FailureReason
} for 1 but 5 Setting, 2 Owner
```

## Witnesses

A start completes with telemetry on and with telemetry off, so SPEC-START-002 is not true of a phase that completes
nothing, and SPEC-START-003's assumption is met.

```alloy
-- SPEC-START-002
run aStartCompletesWithTelemetryOn { some r: Result | telemetryOn[startedWith[r]] } for 1 but 5 Setting, 2 Owner
-- SPEC-START-002, SPEC-START-003
run aStartCompletesWithTelemetryOff { some r: Result | telemetryOff[startedWith[r]] } for 1 but 5 Setting, 2 Owner
```

Each failed outcome is reachable, the last two for each service.

```alloy
-- SPEC-START-004, SPEC-START-006
run aStartFailsOnItsConfiguration {
  some s: Start | outcome[s] = InvalidSystemConfiguration
} for 1 but 5 Setting, 2 Owner
run aStartFailsOnAPartOfTelemetry {
  some s: Start | outcome[s] = TelemetryFailedToStart
} for 1 but 5 Setting, 2 Owner
run aStartFailsOnItsCollector {
  some s: Start | outcome[s] = ServiceDidNotAnswer and CollectorService in failedChecks[s].FailureReason
} for 1 but 5 Setting, 2 Owner
run aStartFailsOnItsSessionStore {
  some s: Start | outcome[s] = ServiceDidNotAnswer and SessionStoreService in failedChecks[s].FailureReason
} for 1 but 5 Setting, 2 Owner
```

## Limits

- **Alloy checks are exhaustive within scope 1:** one start, one result and one system configuration, with the five
  settings and two setting owners this file opens. Every check reads one start at a time and compares it with no other,
  so a second adds no case.
- **Modeled as a fact:** that a result is of a completed start. The [startup pipeline](pipeline.md) checks the order of
  stages the fact rests on.
- **Reviewed, not checked:** that a container's outcome never depends on another container's start. An outcome here is a
  function of one start alone, and the [startup pipeline](pipeline.md#each-containers-start) states the rule.
- **Not modeled:** which part of telemetry failed (PREETS-OPS-010 AC2). The table states that it is named, and no check
  holds it.
- **Not modeled:** a start that fails after every check passed, such as one that cannot begin to serve. Neither a
  setting nor a service is at fault then, and PREETS-OPS-010 AC3 has the process output name which part of the start
  failed.
- **One service beside the collector.** That every remaining check runs whatever another gives is checked for the
  services contributed here, and only the session store is checked after telemetry, so no start here fails on two
  services at once, and the check of SPEC-START-006 never meets a start that names one of two failures.
