---
title: Startup result
---

# Startup result: how a container's start ends, and what a completed one gives

A start takes the [system configuration](system_configuration.md) a deployment is given and either completes or fails.
The run is one container's: each container of a deployment starts on its own, as the
[startup pipeline](pipeline.md#each-containers-start) says. A completed start gives a **result**: the valid system
configuration it started with, and the values that configuration gives each setting a stage uses. A failed start gives
none. This file says which **outcome** a start has, in startup's own words and without naming any request; the
[startup pipeline](pipeline.md) orders the stages.

How a request phase takes what a result gives is not here. The [phase boundary](../system/start.md) opens this file and
the request phase's environment and holds that hand-over, so this file opens only files under `startup/` and the shared
[health check](../health_check/README.md), and none of another phase. Each claim's
sentence is in the [claim map](README.md#container-start-claims).

## What the model holds

A start has a system configuration and meets a world the model leaves free: which failures the check of each external service would end with if the
start ran it, whether a part of telemetry fails to start, which tenant files the start finds and which of them fail
their check, whether the configuration directory is usable, whether the tenant file check runs out of time, and whether
the container can begin to serve. Every failure is possible, and so is none, so no claim here rests on a service that
always answers.

From those, a start's course follows. Telemetry's settings are judged first, and telemetry **starts** when they are
valid, it is on and none of its parts fails to start, whatever any other setting holds. The rest of the system
configuration is judged after that, so a start that stops on it stops with telemetry running. **Telemetry is ready**
when the system configuration is valid and telemetry is off, or when it has started and its collector accepted the
start's span. The other configured services are checked only once telemetry is ready, by the same
[health check](../health_check/pipeline.md). The tenant files are checked once
every service has accepted, as the [tenant file check](tenant_files.md) says, and the container begins to serve last.

```alloy
module startup/result
open startup/system_configuration
open startup/health_checks
open health_check/pipeline
open startup/telemetry
open startup/session_store

-- an external service another setting owner adds. Without one, a start that only ever checked the session store and the
-- collector would pass every check, and no start could meet two services that fail in one health check, because those two
-- are never checked together
sig AddedService extends ExternalService {}

sig Start {
  configuration: one SystemConfiguration,
  failures: ExternalService -> Failure,
  files: set CheckedTenantFile
}
-- a tenant file a start checks: each one in the configuration directory and, in static mode, the static alias's, there or
-- not. Those that fail are unreadable, malformed for this release or, the static alias's, missing
sig CheckedTenantFile {}
sig FailingTenantFile in CheckedTenantFile {}
-- the starts whose configuration directory is not usable, and those whose tenant file check runs out of time
sig DirectoryNotUsable, TenantFileCheckRunsOut in Start {}
-- the starts in which a part of telemetry other than its collector cannot start
sig TelemetryPartFails in Start {}
-- the starts in which the container cannot begin to serve
sig ServingFails in Start {}

pred telemetryStarts[s: Start] {
  telemetrySettingsValid[s.configuration] and telemetryOn[s.configuration] and s not in TelemetryPartFails
}

pred telemetryReady[s: Start] {
  valid[s.configuration]
  telemetryOn[s.configuration] implies (telemetryStarts[s] and healthCheckPasses[CollectorService, s.failures])
}

fun checkedServices[s: Start]: set ExternalService {
  { v: configuredServices[s.configuration] |
      valid[s.configuration] and (v = CollectorService implies telemetryStarts[s] else telemetryReady[s]) }
}

pred tenantFilesFail[s: Start] {
  s in DirectoryNotUsable + TenantFileCheckRunsOut or some s.files & FailingTenantFile
}

abstract sig Outcome {}
one sig Completed, InvalidSystemConfiguration, TelemetryFailedToStart, ServiceDidNotAnswer,
  TenantFilesFailed, ServingDidNotBegin extends Outcome {}

fun outcome[s: Start]: one Outcome {
  not telemetrySettingsValid[s.configuration] => InvalidSystemConfiguration
  else (telemetryOn[s.configuration] and s in TelemetryPartFails) => TelemetryFailedToStart
  else not valid[s.configuration] => InvalidSystemConfiguration
  else not healthCheckPasses[checkedServices[s], s.failures] => ServiceDidNotAnswer
  else tenantFilesFail[s] => TenantFilesFailed
  else s in ServingFails => ServingDidNotBegin
  else Completed
}

-- a start on which no setting, service or part of telemetry is at fault
pred nothingEarlierAtFault[s: Start] {
  valid[s.configuration]
  telemetryOn[s.configuration] implies telemetryStarts[s]
  no configuredServices[s.configuration] <: s.failures
}

-- the failures a failed start may tell, each with the service it is of: the process output tells at least one of them
fun failuresTold[s: Start]: ExternalService -> Failure {
  outcome[s] = ServiceDidNotAnswer => report[checkedServices[s], s.failures] else none -> none
}

sig Result { start: one Start }

-- SPEC-START-019, SPEC-START-026: kept by Start deployment, which runs only once every earlier stage has passed
fact aResultIsOfACompletedStart { all r: Result | outcome[r.start] = Completed }

fun startedWith[r: Result]: one SystemConfiguration { r.start.configuration }
fun givenValue[r: Result, s: Setting]: lone univ { startedWith[r].given[s] }
```

Each failed outcome is the failure of one step of the start that PREETS-OPS-010 lets an operator tell apart, and of the
stages of the [startup pipeline](pipeline.md) that make up that step:

| Outcome                      | Step                             | Stages                                                       |
| ---------------------------- | -------------------------------- | ------------------------------------------------------------ |
| Invalid system configuration | Reading the system configuration | Validate telemetry settings or Validate system configuration |
| Telemetry failed to start    | Starting telemetry               | Start telemetry                                              |
| Service did not answer       | Checking that external service   | Check collector or Check other services, for that service    |
| Tenant files failed          | Checking the tenant files        | Check tenant files                                           |
| Serving did not begin        | Beginning to serve               | Start deployment                                             |

## Claims

SPEC-PIPE-001's outcome half: the [startup pipeline](pipeline.md) holds that a deployment starts only after its system
configuration was validated, and the first check that a completed start's system configuration is valid. An outcome that
tolerated one invalid setting fails it.

SPEC-START-019: a result exists only for a start whose every check passed. The check reads the services from the system
configuration and how their checks end from the world, not from which services the start checked or whether a health check
passed, so a start that skipped a configured service, one another setting owner adds included, or completed whatever failure one gave, fails it. So does one that completed with telemetry on and not
started, whatever kept it from starting. A deployment that took traffic without a service it is
configured to use would fail requests, or serve unobserved, where the deployment it replaces does not.

```alloy
-- SPEC-PIPE-001
check aResultHasValidSystemConfiguration {
  all r: Result | valid[startedWith[r]]
} for 1 but 5 Setting, 2 Owner

-- SPEC-START-019
check everyConfiguredServiceAcceptedBeforeAResult {
  all r: Result, v: configuredServices[startedWith[r]] | no r.start.failures[v]
  all r: Result | telemetryOn[startedWith[r]] implies telemetryStarts[r.start]
} for 1 but 5 Setting, 2 Owner, 3 ExternalService
```

SPEC-START-001's outcome half, and part of SPEC-START-038: the [startup pipeline](pipeline.md) holds that telemetry is
ready before any other service is checked, so a start whose collector fails has checked nothing else, and its collector
is the only service it can name. The check reads the collector's failure from the world and leaves every other service's
free. A start that went on to the other services whatever its collector did fails it, and so does one that named a
service it is configured to use and never checked.

```alloy
-- SPEC-START-001, SPEC-START-038
check aStartStoppedByItsCollectorNamesOnlyThat {
  all s: Start | (valid[s.configuration] and telemetryStarts[s] and some s.failures[CollectorService]) implies
    (checkedServices[s] = CollectorService and failuresTold[s].Failure = CollectorService)
} for 1 but 5 Setting, 2 Owner, 3 ExternalService
```

SPEC-START-020: with telemetry off, a start never waits on telemetry, so a developer or a test runs Pre-ETS with no
collector. A start that asked the collector anyway, or needed telemetry's parts to start, fails this check. The second line
holds the same of a start that fails for another cause: it never blames telemetry, nor checks the
collector.

```alloy
-- SPEC-START-020
check telemetryOffNeverFailsAStart {
  all s: Start | (valid[s.configuration] and telemetryOff[s.configuration]
      and s not in ServingFails and not tenantFilesFail[s]
      and all v: configuredServices[s.configuration] - CollectorService | no s.failures[v])
    implies (outcome[s] = Completed and CollectorService not in checkedServices[s])
  all s: Start | telemetryOff[s.configuration] implies
    (outcome[s] != TelemetryFailedToStart and CollectorService not in checkedServices[s])
} for 1 but 5 Setting, 2 Owner, 3 ExternalService
```

SPEC-START-011's outcome half: the [startup pipeline](pipeline.md) holds that telemetry starts only after its settings
are valid, and the outcome has to agree with that order, which no fact here makes it do. A start whose telemetry settings
are invalid is told that its system configuration is, whatever telemetry's parts would do, so an operator with a bad
collector endpoint or headers is not sent to telemetry itself. An outcome that reported a failed part of telemetry ahead
of an invalid telemetry setting fails this check.

```alloy
-- SPEC-START-011, SPEC-START-037
check telemetryFailsToStartOnlyWithValidSettings {
  all s: Start | outcome[s] = TelemetryFailedToStart implies
    (telemetrySettingsValid[s.configuration] and telemetryOn[s.configuration] and s in TelemetryPartFails)
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-026's outcome half, and SPEC-START-031's: a completed start found a usable configuration directory and no
tenant file that failed, a static alias's missing one included, in the time the check has.
The check reads the files from the world, so an outcome that went on after a failing file fails it. A deployment that
took traffic with a file its release cannot parse would fail that tenant's requests, where the one it replaces serves
them.

```alloy
-- SPEC-START-026, SPEC-START-031
check aResultHasOnlyValidTenantFiles {
  all r: Result | r.start not in DirectoryNotUsable + TenantFileCheckRunsOut and no r.start.files & FailingTenantFile
} for 1 but 5 Setting, 2 Owner, 2 CheckedTenantFile
```

SPEC-START-036 and SPEC-START-037: an operator who reads which stage failed is never sent to one that is not at fault. The
check, with the one above for telemetry, reads each outcome's cause from the world: a setting that is invalid or missing,
a configured service that did not accept, a tenant file check that failed, or a container that cannot begin to serve. A
later stage is told only when nothing earlier is at fault, because it never ran otherwise. The last line holds
SPEC-START-025, and that every start with a fault has a stage to tell: a start completes exactly when nothing is at
fault. An outcome that
told a tenant file ahead of a service that did not answer fails the third line, one that told a service when only a
setting was invalid fails the second, and one that completed though the container cannot begin to serve fails the last.

```alloy
-- SPEC-START-036, SPEC-START-037, SPEC-START-025
check aFailedStartTellsAStageThatFailed {
  all s: Start | outcome[s] = InvalidSystemConfiguration implies not valid[s.configuration]
  all s: Start | outcome[s] = ServiceDidNotAnswer implies (valid[s.configuration]
    and (telemetryOn[s.configuration] implies telemetryStarts[s])
    and some v: configuredServices[s.configuration] | some s.failures[v])
  all s: Start | outcome[s] = TenantFilesFailed implies (nothingEarlierAtFault[s] and tenantFilesFail[s])
  all s: Start | outcome[s] = ServingDidNotBegin implies
    (nothingEarlierAtFault[s] and not tenantFilesFail[s] and s in ServingFails)
  all s: Start | (nothingEarlierAtFault[s] and not tenantFilesFail[s] and s not in ServingFails) iff
    outcome[s] = Completed
} for 1 but 5 Setting, 2 Owner, 3 ExternalService, 2 CheckedTenantFile
```

SPEC-START-038: one stage can check several services, so the stage alone does not tell an operator which one to look at.
The check reads how each named service's check ends from the world, so a start that named every service it checked, a
collector that accepted included, fails it. So does one that named a service with the error another one met, which would
send the operator to the right service for the wrong reason. The check runs with a service
beside the two this spec declares and with two failures, so that two services checked together can fail differently.

```alloy
-- SPEC-START-038
check aFailedHealthCheckNamesItsService {
  all s: Start | outcome[s] = ServiceDidNotAnswer implies {
    some failuresTold[s]
    all v: ExternalService, f: failuresTold[s][v] | v in configuredServices[s.configuration] and f in s.failures[v]
  }
} for 1 but 5 Setting, 2 Owner, 3 ExternalService, 2 Failure
```

## What a start writes to the process output

### Properties

SPEC-START-036, SPEC-START-037 and SPEC-START-038 follow from these properties:

- A failed start writes to the process output which stage failed and the error that stage met, and does not end before it
  has. When several things are wrong, one stage that failed is enough. It is written there whether or not telemetry
  carries it as well.
- The error is the one the language, framework or operating system reports. How it is worded, and which setting, service
  detail, tenant file or part it speaks of, is not set here. An error may repeat what a stage was given, so what
  SPEC-SYS-003 keeps out is taken out of it.
- An unexpected error inside a stage is that stage's failure.
- A stage that runs a health check is told together with a service that did not accept, because PREETS-OPS-010 AC2 lets an
  operator tell the check of each external service apart, and one stage can check several
  (SPEC-START-038). When several did not accept, naming one is enough, and naming each is allowed. A
  service that is named comes with the error its own check met, as the health check reports it (SPEC-HEALTH-001).
- A stage that did not fail, or did not run, is never said to have failed.
- A failed start whose telemetry started also sends its log records through telemetry (SPEC-LOGGING-006). One that stops
  on telemetry's own settings has no telemetry to send them through, and a collector that did not answer receives none.

### Named examples

| What happens                                            | Stage told                                                              | An error that would do                                   |
| ------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------- |
| The log level is `bogus`                                | Validate system configuration                                           | The validation error for that setting                    |
| The collector endpoint is unset, with telemetry on      | Validate telemetry settings                                             | The validation error for that setting                    |
| Metrics cannot start                                    | Start telemetry                                                         | The error metrics met                                    |
| The session store refuses the password                  | Check other services, for the session store                             | The store's own refusal, without the password            |
| The configuration directory does not exist              | Check tenant files                                                      | No such file or directory                                |
| A tenant file does not parse                            | Check tenant files                                                      | The parser's error                                       |
| Two settings are invalid                                | Validate system configuration                                           | The error for either one, or for both                    |
| The session store does not answer, and a file is broken | Check other services, for the session store, and not Check tenant files | A connection error, without the store's address and port |
| The collector and the session store are both down       | Check collector, for the collector, and nothing of the session store    | A connection error, without the address and port         |
| The port to listen on is taken                          | Start deployment                                                        | Address already in use, without the port                 |

## Witnesses

A start completes with telemetry on and with telemetry off, so SPEC-START-019 is not true of a phase that completes
nothing, and SPEC-START-020's assumption is met.

```alloy
-- SPEC-START-001, SPEC-START-019
run aStartCompletesWithTelemetryOn { some r: Result | telemetryOn[startedWith[r]] } for 1 but 5 Setting, 2 Owner
-- SPEC-START-019, SPEC-START-020
run aStartCompletesWithTelemetryOff { some r: Result | telemetryOff[startedWith[r]] } for 1 but 5 Setting, 2 Owner
```

Each failed outcome is reachable, the first on telemetry's settings and on another setting once telemetry started, and a
service's failure for each service.

```alloy
-- SPEC-START-008, SPEC-START-036, SPEC-START-037
run aStartFailsOnItsTelemetrySettings {
  some s: Start | outcome[s] = InvalidSystemConfiguration and not telemetrySettingsValid[s.configuration]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-008
run aStartFailsOnAnotherSettingWithTelemetryStarted {
  some s: Start | outcome[s] = InvalidSystemConfiguration and telemetryStarts[s]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-008
run aPartOfTelemetryFailsBeforeAnotherSettingIsJudged {
  some s: Start | outcome[s] = TelemetryFailedToStart and not valid[s.configuration]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-020, SPEC-START-011
run aStartFailsOnAPartOfTelemetry {
  some s: Start | outcome[s] = TelemetryFailedToStart
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-036, SPEC-START-037, SPEC-START-038
run aStartFailsOnItsCollector {
  some s: Start | outcome[s] = ServiceDidNotAnswer and some s.failures[CollectorService]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-036, SPEC-START-037, SPEC-START-038
run aStartFailsOnItsSessionStore {
  some s: Start | outcome[s] = ServiceDidNotAnswer and SessionStoreService in checkedServices[s]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-001, SPEC-START-038
run aStartFailsWithBothItsServicesDown {
  some s: Start | failuresTold[s].Failure = CollectorService and some s.failures[SessionStoreService]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-038
run aStartFailsOnTwoServicesThatFailDifferently {
  some s: Start | s.failures[SessionStoreService] != s.failures[AddedService]
    and SessionStoreService + AddedService in failuresTold[s].Failure
} for 1 but 5 Setting, 2 Owner, 3 ExternalService, 2 Failure
-- SPEC-START-026
run aStartFailsOnOneOfItsTenantFiles {
  some s: Start | outcome[s] = TenantFilesFailed and some s.files - FailingTenantFile
    and s not in DirectoryNotUsable + TenantFileCheckRunsOut
} for 1 but 5 Setting, 2 Owner, 2 CheckedTenantFile
-- SPEC-START-026
run aStartCompletesWithATenantFile { some r: Result | some r.start.files } for 1 but 5 Setting, 2 Owner
-- SPEC-START-026
run aStartFailsOnItsConfigurationDirectory {
  some s: Start | outcome[s] = TenantFilesFailed and s in DirectoryNotUsable and no s.files
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-036, SPEC-START-037
run aStartCannotBeginToServe {
  some s: Start | outcome[s] = ServingDidNotBegin
} for 1 but 5 Setting, 2 Owner
```

## Limits

- **Alloy checks are exhaustive within scope 1:** one start, one result and one system configuration, with the five
  settings and two setting owners this file opens. Every check reads one start at a time and compares it with no other, so
  a second adds no case. The checks of tenant files run with two of them, so that one start holds a file that fails and
  one that does not. Every check that reads the configured services runs with a third external service, so that it covers a
  service another setting owner adds. One failure is enough wherever a check asks only whether a service has any. The check
  of SPEC-START-038 asks whose a failure is, so it runs with two.
- **Taken as given:** which tenant files fail. The model does not say why one does, nor which resolution mode a start has,
  so that a missing file fails only in static mode is the [tenant file check](tenant_files.md)'s rule (SPEC-START-031).
- **Modeled as a fact:** that a result is of a completed start. The [startup pipeline](pipeline.md) checks the order of
  stages the fact rests on.
- **Reviewed, not checked:** that a container's outcome never depends on another container's start. An outcome here is a
  function of one start alone, and the [startup pipeline](pipeline.md#each-containers-start) states the rule.
- **Not modeled:** an unexpected error inside a stage, such as one while the settings are read, and that each part of
  telemetry starts on its own (SPEC-START-010). Each is a rule, here and in [telemetry.md](telemetry.md).
- **Rules, not models.** That the stage, the service and the error are written to the process output, for SPEC-START-036,
  SPEC-START-037 and SPEC-START-038, is held by properties and named examples, reviewed and not tool-checked, for tests of the code to derive
  from. The model holds which outcome a start has, and which services it may name, each with which
  failures. Where an outcome stands for two stages,
  which of the two is told is a rule: Validate telemetry settings when one of telemetry's settings is at fault, and
  Check collector when the collector is the service named.
