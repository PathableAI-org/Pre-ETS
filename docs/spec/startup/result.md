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

A start has a system configuration and meets a world the model leaves free: what each external service would reply if the start checked it, whether a part of telemetry other than the collector fails to start, which tenant files the
configuration directory holds and which of them fail their check, whether that directory is usable, and whether another
part of the start fails once every service has accepted. Every reply and every
broken part is possible, so no claim here rests on a service that always answers.

From those, a start's course follows. Telemetry's settings are judged first, and telemetry **starts** when they are
valid, it is on and none of its parts fails to start, whatever any other setting holds. The rest of the system
configuration is judged after that, so a start that stops on it stops with telemetry running. **Telemetry is ready**
when the system configuration is valid and telemetry is off, or when it has started and its collector accepted the
start's span. The other configured services are checked only once telemetry is ready, and then all of them are,
whatever each replies. The tenant files are checked once every service has accepted, as the
[tenant file check](tenant_files.md) says.

```alloy
module startup/result
open startup/system_configuration
open startup/health_checks
open startup/telemetry
open startup/session_store

sig Start {
  configuration: one SystemConfiguration,
  reply: ExternalService -> one Reply,
  files: set CheckedTenantFile
}
-- a tenant file a start checks: each one in the configuration directory and, in static mode, the static alias's, there or
-- not. Those that fail are the ones the check found, before it ended, to be unreadable, malformed for this release or, the
-- static alias's, missing. A check that ran out of time makes another part fail, so no such start completes
sig CheckedTenantFile {}
sig FailingTenantFile in CheckedTenantFile {}
-- the starts whose configuration directory is not usable
sig DirectoryNotUsable in Start {}
-- the starts in which a part of telemetry other than its collector cannot start
sig TelemetryPartFails in Start {}
-- the starts in which another part fails once every service has accepted, such as the tenant file check running out of
-- time, or beginning to serve
sig OtherPartFails in Start {}
-- SPEC-START-006: a second service checked after telemetry, only for that claim's check to meet a start on which two
-- services fail. No setting owner contributes it
sig LaterService extends ExternalService {} { address = SessionStoreAddress }


pred telemetryStarts[s: Start] {
  telemetrySettingsValid[s.configuration] and telemetryOn[s.configuration] and s not in TelemetryPartFails
}

pred telemetryReady[s: Start] {
  valid[s.configuration]
  telemetryOn[s.configuration] implies (telemetryStarts[s] and s.reply[CollectorService] = Accepted)
}

fun checkedServices[s: Start]: set ExternalService {
  { v: configuredServices[s.configuration] |
      valid[s.configuration] and (v = CollectorService implies telemetryStarts[s] else telemetryReady[s]) }
}

-- what a failed start names: each service whose check failed
fun failedChecks[s: Start]: set ExternalService { { v: checkedServices[s] | s.reply[v] = NotAccepted } }

abstract sig Outcome {}
one sig Completed, InvalidSystemConfiguration, TelemetryFailedToStart, ServiceDidNotAnswer,
  TenantFileFailed, AnotherPartFailed extends Outcome {}

fun outcome[s: Start]: one Outcome {
  not telemetrySettingsValid[s.configuration] => InvalidSystemConfiguration
  else (telemetryOn[s.configuration] and s in TelemetryPartFails) => TelemetryFailedToStart
  else not valid[s.configuration] => InvalidSystemConfiguration
  else some failedChecks[s] => ServiceDidNotAnswer
  else s in DirectoryNotUsable => AnotherPartFailed
  else some (s.files & FailingTenantFile) => TenantFileFailed
  else s in OtherPartFails => AnotherPartFailed
  else Completed
}

-- what a failed start names: each setting that makes its system configuration invalid
fun namedSettings[s: Start]: set Setting {
  outcome[s] = InvalidSystemConfiguration => named[s.configuration] else none
}

-- what a failed start names: each tenant file that failed its check
fun namedTenantFiles[s: Start]: set CheckedTenantFile {
  outcome[s] = TenantFileFailed => s.files & FailingTenantFile else none
}

-- a start on which no setting, service or part of telemetry is at fault
pred nothingEarlierAtFault[s: Start] {
  valid[s.configuration]
  telemetryOn[s.configuration] implies telemetryStarts[s]
  all v: configuredServices[s.configuration] | s.reply[v] = Accepted
}

sig Result { start: one Start }

-- SPEC-START-019, SPEC-START-026: kept by Start deployment, which runs only once every earlier stage has passed
fact aResultIsOfACompletedStart { all r: Result | outcome[r.start] = Completed }

fun startedWith[r: Result]: one SystemConfiguration { r.start.configuration }
fun givenValue[r: Result, s: Setting]: lone univ { startedWith[r].given[s] }
```

| Outcome                      | What the failed start names                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| Completed                    |                                                                                            |
| Invalid system configuration | Every setting that makes it invalid, and no value (SPEC-CONFIG-015, SPEC-CONFIG-016)       |
| Telemetry failed to start    | Each part of telemetry that failed, and no setting (SPEC-START-032)                        |
| Service did not answer       | Each service whose check failed (SPEC-START-034, SPEC-START-035, SPEC-START-006)           |
| Tenant file failed           | Each tenant file that failed its check, by its tenant alias (SPEC-START-027)               |
| Another part failed          | The part of the start that failed, and no setting, service or tenant file (SPEC-START-030) |

Every failed start writes what it names to the process output. A failed start whose telemetry started also sends it
through telemetry: one that stops on invalid system configuration after telemetry started (SPEC-START-008), one
whose service did not answer, one that a tenant file made fail, and one that another part made fail. One whose telemetry failed to start sends it through tracing and log export, whichever of them started
(SPEC-START-010). One that stops on telemetry's own settings has no telemetry to send it through.

## Claims

SPEC-PIPE-001's outcome half: the [startup pipeline](pipeline.md) holds that a deployment starts only after its system
configuration was validated, and the first check that a completed start's system configuration is valid. An outcome that
tolerated one invalid setting fails it.

SPEC-START-019: a result exists only for a start whose every check passed. The check reads the services from the system
configuration and their replies from the world, not from which services the start checked, so a start that skipped a
configured service, or completed whatever one replied, fails it. So does one that completed with telemetry on and not
started, whatever kept it from starting. A deployment that took traffic without a service it is
configured to use would fail requests, or serve unobserved, where the deployment it replaces does not.

```alloy
-- SPEC-PIPE-001
check aResultHasValidSystemConfiguration {
  all r: Result | valid[startedWith[r]]
} for 1 but 5 Setting, 2 Owner

-- SPEC-START-019
check everyConfiguredServiceAcceptedBeforeAResult {
  all r: Result, v: configuredServices[startedWith[r]] | r.start.reply[v] = Accepted
  all r: Result | telemetryOn[startedWith[r]] implies telemetryStarts[r.start]
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-020: with telemetry off, a start never waits on telemetry, so a developer or a test runs Pre-ETS with no
collector. A start that asked the collector anyway, or needed telemetry's parts to start, fails this check. The second line
holds the same of a start that fails for another cause: it never blames telemetry, nor checks the
collector.

```alloy
-- SPEC-START-020
check telemetryOffNeverFailsAStart {
  all s: Start | (valid[s.configuration] and telemetryOff[s.configuration]
      and s not in OtherPartFails + DirectoryNotUsable and no s.files & FailingTenantFile
      and all v: configuredServices[s.configuration] - CollectorService | s.reply[v] = Accepted)
    implies (outcome[s] = Completed and CollectorService not in checkedServices[s])
  all s: Start | telemetryOff[s.configuration] implies
    (outcome[s] != TelemetryFailedToStart and CollectorService not in checkedServices[s])
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-034: a service that was not checked is never named, because nothing is known of it: when the collector fails,
the start stops there and names the collector alone, which the second line holds. A start that fails on its system
configuration or on a part of telemetry stops before any service matters, so it names none, even when telemetry started
and the collector would not have answered.

```alloy
-- SPEC-START-034, SPEC-START-006
check aFailedStartNamesOnlyServicesThatFailed {
  all s: Start | failedChecks[s] in { v: configuredServices[s.configuration] | s.reply[v] != Accepted }
  all s: Start | (valid[s.configuration] and telemetryStarts[s] and s.reply[CollectorService] != Accepted) implies
    failedChecks[s] = CollectorService
  all s: Start | outcome[s] in InvalidSystemConfiguration + TelemetryFailedToStart implies no failedChecks[s]
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-035: a start that a service made fail tells its operator which service to look at. The first line holds that a
start that says a service did not answer names one, and had valid system configuration and a configured service that did
not accept. A start that reported an invalid setting that way, or a failed part of telemetry, fails it. The last line
holds that each failed start modeled here has a cause it can name.

```alloy
-- SPEC-START-035
check aStartAServiceMadeFailNamesAService {
  all s: Start | outcome[s] = ServiceDidNotAnswer implies
    (valid[s.configuration] and some failedChecks[s]
      and some v: configuredServices[s.configuration] | s.reply[v] != Accepted)
  all s: Start | (valid[s.configuration] and outcome[s] != Completed and no failedChecks[s]) implies
    ((telemetryOn[s.configuration] and s in TelemetryPartFails) or outcome[s] in TenantFileFailed + AnotherPartFailed)
} for 1 but 5 Setting, 2 Owner
```

SPEC-START-006: once telemetry is ready, an operator sees every service that failed in one start, not one for each
failed start. A start that stopped at the first service that failed breaks this rule, and so does one that reports a tenant file
instead of the service, which the second line holds. The check runs with a third service, so it meets
a start on which two fail. The collector, which is checked before telemetry
is ready, is held by the second line of the check of SPEC-START-034. Operators would notice that every
failure is reported at once. It is kept free to change, not promised, because a later check may only make sense once
another has passed.

```alloy
-- SPEC-START-006, SPEC-START-035
check aFailedStartNamesEveryServiceThatFailed {
  all s: Start | telemetryReady[s] implies
    { v: configuredServices[s.configuration] | s.reply[v] != Accepted } in failedChecks[s]
  all s: Start | some failedChecks[s] implies outcome[s] = ServiceDidNotAnswer
} for 1 but 5 Setting, 2 Owner, 3 ExternalService
-- SPEC-START-006
run aStartFailsOnTwoServices {
  some s: Start | outcome[s] = ServiceDidNotAnswer and #failedChecks[s] = 2
} for 1 but 5 Setting, 2 Owner, 3 ExternalService
```

SPEC-START-011's outcome half: the [startup pipeline](pipeline.md) holds that telemetry starts only after its settings
are valid, and the outcome has to agree with that order, which no fact here makes it do. A start whose telemetry settings
are invalid is told that system configuration is invalid, whatever its parts would do, so an operator with a bad
collector endpoint or headers is sent to that setting (PREETS-OPS-010 AC1). An outcome that reported a failed part of
telemetry ahead of an invalid telemetry setting fails the first check. That check also holds SPEC-START-032's outcome
half: a start that says telemetry failed to start had telemetry on and a part of it that failed.

SPEC-START-033's outcome half: when a part of telemetry fails, the start says so, whatever else is wrong. Telemetry starts
before any other setting is judged and before any service or tenant file is checked, so at that point nothing else is known.
Operators would notice which cause they are told first. It is kept free to change, not promised, because PREETS-OPS-010
AC1 asks for one of the causes, and a later version may tell both.

```alloy
-- SPEC-START-011, SPEC-START-032
check telemetryFailsToStartOnlyWithValidSettings {
  all s: Start | outcome[s] = TelemetryFailedToStart implies
    (telemetrySettingsValid[s.configuration] and telemetryOn[s.configuration] and s in TelemetryPartFails)
} for 1 but 5 Setting, 2 Owner

-- SPEC-START-033
check aFailedPartOfTelemetryIsAlwaysTold {
  all s: Start | (telemetrySettingsValid[s.configuration] and telemetryOn[s.configuration] and s in TelemetryPartFails)
    implies outcome[s] = TelemetryFailedToStart
} for 1 but 5 Setting, 2 Owner
```

SPEC-CONFIG-015's outcome half, and SPEC-CONFIG-019's: the [system configuration](system_configuration.md) model holds which settings make system
configuration invalid, and this check that what a start that stops on it names is what the operator has to fix. A
second start with every named setting fixed, and nothing else changed, names no setting but one that waited for a fixed one
to give a value. A start that stops on it names at least one setting, and none that is valid. And a start that
leaves a named setting as it is never completes, while each setting that others depend on, and that was not named, gives
the same value. A start that named only telemetry's settings when Validate
telemetry settings stopped it fails the first line, and one that named a setting that needs no change fails the others.

```alloy
-- SPEC-CONFIG-015, SPEC-CONFIG-019
check fixingWhatAStartNamesIsEnoughAndNeeded {
  all s, t: Start | (outcome[s] = InvalidSystemConfiguration
      and (all x: namedSettings[s] | t.configuration.state[x] = SettingValid)
      and (all x: Setting - namedSettings[s] | t.configuration.state[x] = s.configuration.state[x]
        and (some s.configuration.given[x] implies t.configuration.given[x] = s.configuration.given[x])))
    implies namedSettings[t] in { x: Setting | some x.^dependsOn & namedSettings[s] }
  all s: Start | outcome[s] = InvalidSystemConfiguration implies some namedSettings[s]
  all s: Start | no x: namedSettings[s] | s.configuration.state[x] = SettingValid
  all s, t: Start | ((all y: Setting.dependsOn - namedSettings[s] | some s.configuration.given[y] implies
        t.configuration.given[y] = s.configuration.given[y])
      and some x: namedSettings[s] | t.configuration.state[x] = s.configuration.state[x])
    implies outcome[t] != Completed
} for 1 but 5 Setting, 2 Owner, 2 Start, 2 SystemConfiguration

-- SPEC-CONFIG-015, SPEC-CONFIG-019
run fixingWhatAStartNamesFixesIt {
  some s, t: Start | outcome[s] = InvalidSystemConfiguration and outcome[t] = Completed
    and sameDependedOn[s.configuration, t.configuration]
    and (all x: Setting - namedSettings[s] | t.configuration.state[x] = s.configuration.state[x])
} for 1 but 5 Setting, 2 Owner, 2 Start, 2 SystemConfiguration
```

SPEC-START-026's outcome half, and SPEC-START-031's: a completed start found a usable configuration directory and no
tenant file that failed, a static alias's missing one included.
The check reads the files from the world, so an outcome that went on after a failing file fails it. A deployment that
took traffic with a file its release cannot parse would fail that tenant's requests, where the one it replaces serves
them.

SPEC-START-027's outcome half: a start that a tenant file made fail names at least one, and only ones that failed, so an
operator knows which file to look at. The second line holds that such a start is never blamed on another part. That all
of them are named is a [visible outcome](README.md#visible-outcomes).

```alloy
-- SPEC-START-026, SPEC-START-031
check aResultHasOnlyValidTenantFiles {
  all r: Result | r.start not in DirectoryNotUsable and no r.start.files & FailingTenantFile
} for 1 but 5 Setting, 2 Owner, 2 CheckedTenantFile

-- SPEC-START-027
check aStartNamesTheTenantFilesThatFailed {
  all s: Start | outcome[s] = TenantFileFailed implies
    (some namedTenantFiles[s] and namedTenantFiles[s] in s.files & FailingTenantFile)
  all s: Start | (nothingEarlierAtFault[s] and s not in DirectoryNotUsable and some s.files & FailingTenantFile)
    implies outcome[s] = TenantFileFailed
} for 1 but 5 Setting, 2 Owner, 2 CheckedTenantFile
```

SPEC-START-030's outcome half: a start says that another part failed only when nothing with a name of its own is at fault,
so an operator is never sent to a part of the start when a setting, a service, a tenant file or telemetry has to be
fixed. A configuration directory that is not usable is such a part's failure: no file in it could be checked. The second line
holds the other direction, and SPEC-START-025: a start on which nothing else is at fault says that another part failed when one did, and
completes when none did. An outcome that reported another part ahead of a setting, a service, a tenant file or telemetry fails the first
line, and one that reported a start that cannot begin to serve as completed fails the second.

```alloy
-- SPEC-START-030, SPEC-START-025
check anotherPartOnlyWhenNothingElseIsAtFault {
  all s: Start | outcome[s] = AnotherPartFailed implies (nothingEarlierAtFault[s]
    and (s in DirectoryNotUsable or (s in OtherPartFails and no s.files & FailingTenantFile)))
  all s: Start | (nothingEarlierAtFault[s] and (s in DirectoryNotUsable or no s.files & FailingTenantFile))
    implies outcome[s] = (s in DirectoryNotUsable + OtherPartFails => AnotherPartFailed else Completed)
} for 1 but 5 Setting, 2 Owner, 2 CheckedTenantFile
```

## What a start writes to the process output

### Properties

SPEC-START-030, SPEC-START-032 and SPEC-START-033 follow from these properties, and SPEC-START-034, SPEC-START-035, SPEC-START-027, SPEC-CONFIG-015 and
SPEC-CONFIG-019 from the first two:

- Every failed start writes its outcome and what it names to the process output, and does not end before it has. It is
  written there whether or not telemetry carries it as well.
- It writes no outcome but its own, and names nothing that did not fail, so an operator who reads that telemetry failed to
  start is never looking at a start that another cause made fail.
- A start that another part made fail names that part, such as beginning to serve, and gives the detail of the failure
  with the values SPEC-SYS-003 keeps out taken out.

### Named examples

SPEC-START-030, SPEC-START-032 and SPEC-START-033: each example has valid system configuration, services that accept and valid tenant files.
The [tenant file check](tenant_files.md#named-examples) has its own examples.

| What happens                                                      | Start | Process output                                          |
| ----------------------------------------------------------------- | ----- | ------------------------------------------------------- |
| Metrics cannot start                                              | Fails | Says that telemetry failed to start, and names metrics  |
| Tracing and log export cannot start                               | Fails | Says that telemetry failed to start, and names both     |
| The container cannot begin to serve                               | Fails | Names beginning to serve as the part that failed        |
| An unexpected error stops the start before any service is checked | Fails | Names the part of the start that failed, and no service |

## Witnesses

A start completes with telemetry on and with telemetry off, so SPEC-START-019 is not true of a phase that completes
nothing, and SPEC-START-020's assumption is met.

```alloy
-- SPEC-START-019
run aStartCompletesWithTelemetryOn { some r: Result | telemetryOn[startedWith[r]] } for 1 but 5 Setting, 2 Owner
-- SPEC-START-019, SPEC-START-020
run aStartCompletesWithTelemetryOff { some r: Result | telemetryOff[startedWith[r]] } for 1 but 5 Setting, 2 Owner
```

Each failed outcome is reachable, the first on telemetry's settings and on another setting once telemetry started, and
the last two for each service. A part of telemetry fails to start while another setting is invalid, so that outcome is
not true only of valid system configuration.

```alloy
-- SPEC-START-034, SPEC-START-035, SPEC-START-006
run aStartFailsOnItsConfiguration {
  some s: Start | outcome[s] = InvalidSystemConfiguration
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-008
run aStartFailsOnItsTelemetrySettings {
  some s: Start | outcome[s] = InvalidSystemConfiguration and not telemetrySettingsValid[s.configuration]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-008
run aStartFailsOnAnotherSettingWithTelemetryStarted {
  some s: Start | outcome[s] = InvalidSystemConfiguration and telemetryStarts[s]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-008, SPEC-START-033
run aPartOfTelemetryFailsBeforeAnotherSettingIsJudged {
  some s: Start | outcome[s] = TelemetryFailedToStart and not valid[s.configuration]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-020, SPEC-START-011
run aStartFailsOnAPartOfTelemetry {
  some s: Start | outcome[s] = TelemetryFailedToStart
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-034, SPEC-START-035
run aStartFailsOnItsCollector {
  some s: Start | outcome[s] = ServiceDidNotAnswer and CollectorService in failedChecks[s]
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-034, SPEC-START-035, SPEC-START-006
run aStartFailsOnItsSessionStore {
  some s: Start | outcome[s] = ServiceDidNotAnswer and SessionStoreService in failedChecks[s]
} for 1 but 5 Setting, 2 Owner
```

```alloy
-- SPEC-START-026, SPEC-START-027
run aStartFailsOnOneOfItsTenantFiles {
  some s: Start | outcome[s] = TenantFileFailed and some s.files - FailingTenantFile
} for 1 but 5 Setting, 2 Owner, 2 CheckedTenantFile
-- SPEC-START-026
run aStartCompletesWithATenantFile { some r: Result | some r.start.files } for 1 but 5 Setting, 2 Owner
-- SPEC-START-026, SPEC-START-030
run aStartFailsOnItsConfigurationDirectory {
  some s: Start | outcome[s] = AnotherPartFailed and s in DirectoryNotUsable
} for 1 but 5 Setting, 2 Owner
-- SPEC-START-030
run aStartFailsOnAnotherPart {
  some s: Start | outcome[s] = AnotherPartFailed and s not in DirectoryNotUsable
} for 1 but 5 Setting, 2 Owner
```

## Limits

- **Alloy checks are exhaustive within scope 1:** one start, one result and one system configuration, with the five
  settings and two setting owners this file opens. Every check but the one of SPEC-CONFIG-015 reads one start at a time and
  compares it with no other, so a second adds no case. That one compares two starts, and runs with two starts and two
  system configurations. The checks of tenant files run with two of them, so that one start holds a file that fails and
  one that does not.
- **Taken as given:** which tenant files fail. The model does not say why one does, nor which resolution mode a start has,
  so that a missing file fails only in static mode is the [tenant file check](tenant_files.md)'s rule (SPEC-START-031).
- **Modeled as a fact:** that a result is of a completed start. The [startup pipeline](pipeline.md) checks the order of
  stages the fact rests on.
- **Reviewed, not checked:** that a container's outcome never depends on another container's start. An outcome here is a
  function of one start alone, and the [startup pipeline](pipeline.md#each-containers-start) states the rule.
- **Not modeled:** which parts of telemetry failed (PREETS-OPS-010 AC2), and that each part starts on its own
  (SPEC-START-010). The table states that each part that failed is named, and [telemetry.md](telemetry.md) holds the
  rule (SPEC-START-032); no check here holds either.
- **Not modeled:** a part of the start that fails before every service has accepted, such as an unexpected error between
  two stages. The model lets another part fail only after that. SPEC-START-030 holds for an earlier failure too, as a rule
  for tests of the code to derive from.
- **Not modeled:** what reaches telemetry. Which failures telemetry can carry follows from the order of stages, which the
  [startup pipeline](pipeline.md) checks (SPEC-START-008); the paragraph under the table states it.
- **Rules, not models.** What the process output says of each outcome (SPEC-CONFIG-015, SPEC-START-027, SPEC-START-030,
  SPEC-START-032, SPEC-START-033) are properties and named examples, reviewed and not tool-checked, for tests of the code
  to derive from. The model holds when each outcome happens and which settings, services and tenant files it names, not where it is
  written or which other part failed.
- **Two services checked after telemetry at most.** Only the session store is contributed. The check of SPEC-START-006 adds
  a second one, so it meets starts on which two services fail. That second service exists only for the check, and no setting owner contributes it.
