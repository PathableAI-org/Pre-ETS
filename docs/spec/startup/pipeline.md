---
title: Startup pipeline
---

# Startup pipeline: which evidence each stage needs and gives when a container starts

This is the one pipeline every container passes through at each of its starts, before it takes traffic, shared by every
spec here. It is stated as evidence like the [request pipeline](../request/pipeline.md): a stage that must come after
another needs something only the earlier stage gives. Its final evidence, started deployment, is what the [phase
boundary](../system/start.md) takes from this phase. Started deployment joins the raw request through Receive request, a
stage the phase boundary declares because it belongs to neither phase. Separately, the phase boundary builds the request
environment from a startup result. A request is served only by a deployment this pipeline started, as the phase boundary
checks.

Its root evidence is the system configuration a deployment is given, the phase's subject, and its final evidence is
started deployment. The model names the root `GivenSystemConfiguration`: one atom that stands for the subject, whose states
the [system configuration](system_configuration.md) model holds. SPEC-PIPE-001 and SPEC-PIPE-005, whose startup halves this file holds, are in the [pipeline claims](../README.md#pipeline-claims), and
SPEC-START-001, SPEC-START-008, SPEC-START-011, SPEC-START-024 and the order halves of SPEC-START-019 and SPEC-START-026 are in the [claim map](README.md#container-start-claims).

| Stage                         | Needs                      | Gives                      | Fails with                                                                                | Note                                                                                                 |
| ----------------------------- | -------------------------- | -------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Start logging                 | System configuration       | Logging started            | never                                                                                     | Reads the logging settings as written, and keeps any that are invalid for a validation stage to name |
| Validate telemetry settings   | Logging started            | Valid telemetry settings   | Invalid system configuration, naming every setting that makes it invalid and no value     | Needs logging started for order only: every failure after it is in the process output                |
| Start telemetry               | Valid telemetry settings   | Telemetry started          | Telemetry failed to start, naming each part that failed                                   | With telemetry off, it starts nothing                                                                |
| Validate system configuration | Telemetry started          | Valid system configuration | Invalid system configuration, naming every setting that makes it invalid and no value     | Needs telemetry started for order only: a failure here appears in telemetry as well                  |
| Check collector               | Valid system configuration | Telemetry ready            | Service did not answer, naming the collector                                              | With telemetry off, it checks nothing                                                                |
| Check session store           | Telemetry ready            | Session store answered     | Service did not answer, naming the session store                                          | Needs telemetry ready for order only: a failure after telemetry is ready appears in a trace          |
| Check tenant files            | Session store answered     | Tenant files checked       | Tenant file failed, naming each one; or another part failed, naming the tenant file check | Needs a session store answer for order only: what every tenant relies on is reported first           |
| Start deployment              | Tenant files checked       | Started deployment         | Another part failed, naming the part of the start that failed                             | Serves only once every check passed                                                                  |

Failure policy: every independent failure. Stages that do not need each other's evidence all run, and every failure is
reported. Start logging has a fallback for every value (SPEC-LOGGING-001). Each stage from Validate telemetry settings to Check collector is needed by
everything after it, so a start stops at the first of them that fails. Every other check of an external service needs only
telemetry ready, so all of them run whatever another gives, and each failure is reported (SPEC-START-006). Check session
store is the one such check, so the table is a chain. Check tenant files runs once those services have answered.

- **Start logging** starts the process output with the [logging settings](logging.md) as they are written, before any
  setting is judged, so it has nothing to wait for and nothing to fail on. A logging setting that is unset or invalid
  gives its fallback, and one that is invalid is named by the validation stage that stops the start, like any other
  setting (SPEC-LOGGING-001). Everything a start reports from here on is in the process output (SPEC-START-024).
- **Validate telemetry settings** applies the [system configuration](system_configuration.md) rules to telemetry's
  settings. When they are valid it gives valid telemetry settings, whatever any other setting holds. When they are not,
  telemetry cannot start, so the start stops here, and this stage judges every other setting as well and names every
  setting that makes system configuration invalid at once, as SPEC-CONFIG-015 says, with no value (SPEC-CONFIG-016).
- **Start telemetry** starts sending telemetry to the collector with what valid telemetry settings give, as
  [telemetry's settings](telemetry.md) say (SPEC-TELEMETRY-006). Each part of telemetry starts on its own
  (SPEC-START-010), and once telemetry has started, the process output's log records are also sent through it
  (SPEC-LOGGING-006). **Telemetry started** means that every part of telemetry started, or that telemetry is off. It
  never contacts the collector.
- **Validate system configuration** applies the same rules to every other setting, and names every setting that makes
  system configuration invalid, the logging settings included, in the process output and through telemetry. It judges
  values alone and never asks what a setting names (SPEC-CONFIG-008); the checks after it do the asking. Judging every
  setting but telemetry's after telemetry has started is what puts a failure on one of them in telemetry
  (SPEC-START-008). What valid system configuration gives the stages after it is in the same rules. The composition
  file [system/start.md](../system/start.md) checks each stage's settings against every contribution's rules.
- **Check collector** checks that the collector accepts the start's span, as the [startup health checks](health_checks.md)
  say. **Telemetry ready** means that telemetry started and its collector accepted the start's span, or that telemetry is
  off.
- **Check session store** asks the session store with the [session store's settings](session_store.md). **Session store
  answered** means that it accepted the request, as the [startup health checks](health_checks.md) say.
- **Check tenant files** reads and parses every tenant file in the configuration directory, as the
  [tenant file check](tenant_files.md) says. **Tenant files checked** means that the directory is usable, every tenant
  file in it is valid for this release (SPEC-START-026) and, in static mode, the static alias has one (SPEC-START-031).
- **Start deployment** starts serving only once every check passed, so a container that failed a check never takes
  traffic from that start.

```alloy
module startup/pipeline
open model/pipeline

one sig GivenSystemConfiguration, LoggingStarted, ValidTelemetrySettings, TelemetryStarted, ValidSystemConfiguration,
  TelemetryReady, SessionStoreAnswered, TenantFilesChecked, StartedDeployment extends Evidence {}

one sig StartLogging extends Stage {} { needs = GivenSystemConfiguration and gives = LoggingStarted }
one sig ValidateTelemetrySettings extends Stage {} { needs = LoggingStarted and gives = ValidTelemetrySettings }
one sig StartTelemetry extends Stage {} { needs = ValidTelemetrySettings and gives = TelemetryStarted }
one sig ValidateSystemConfiguration extends Stage {} { needs = TelemetryStarted and gives = ValidSystemConfiguration }
one sig CheckCollector extends Stage {} { needs = ValidSystemConfiguration and gives = TelemetryReady }
one sig CheckSessionStore extends Stage {} { needs = TelemetryReady and gives = SessionStoreAnswered }
one sig CheckTenantFiles extends Stage {} { needs = SessionStoreAnswered and gives = TenantFilesChecked }
one sig StartDeployment extends Stage {} { needs = TenantFilesChecked and gives = StartedDeployment }
```

## Each container's start

A deployment is one or more containers that share one system configuration, and it has no start of its own apart from
theirs. These properties relate the two:

- Each container runs the whole pipeline at each of its own starts, including one added or restarted later, because its
  permissions and network access are its own. It never relies on a check another container passed.
- A container whose start fails takes no traffic from that start. A start changes nothing that another container
  relies on, waits for none and ends only its own container (SPEC-START-015).
- A deployment starts when at least one of its containers does. So a started deployment, the evidence, is given by one
  container's completed start and stands for the deployment as that container serves it. A request is received by one
  container, so the evidence it rests on is that container's.
- A deployment none of whose containers starts never takes traffic, and the deployment it would replace keeps serving
  (PREETS-OPS-006 AC2).

## Claims

In each check, `Evidence - Stage.gives` is every root evidence, the evidence no stage gives, and removing every step
into one piece of evidence from `flow` leaves what is reachable without it. The checks hold the startup halves of the
SPEC-PIPE claims; the [phase boundary](../system/start.md#the-pipelines-joined) holds that no request is served without
the same evidence.

SPEC-PIPE-001's startup half: a started deployment is not reachable without validating the system configuration, and
Validate system configuration alone gives the evidence that it was validated. A stage
that gives a started deployment from a root other than system configuration fails it.

```alloy
-- SPEC-PIPE-001
assert startedOnlyAfterValidation {
  gives.ValidSystemConfiguration = ValidateSystemConfiguration
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check startedOnlyAfterValidation
```

SPEC-START-019's order half, which SPEC-PIPE-005 rests on: a started deployment is not reachable without a session store
answer, nor without telemetry ready. The first line of each holds that one stage alone gives the evidence, so it always
means the check ran: a stage that handed out a session store answer without asking the store fails it.

```alloy
-- SPEC-START-019, SPEC-PIPE-005
assert startedOnlyAfterSessionStoreAnswered {
  gives.SessionStoreAnswered = CheckSessionStore
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> SessionStoreAnswered))
}
-- SPEC-START-019, SPEC-PIPE-005
check startedOnlyAfterSessionStoreAnswered

-- SPEC-START-019, SPEC-PIPE-005
assert startedOnlyAfterTelemetryReady {
  gives.TelemetryReady = CheckCollector
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> TelemetryReady))
}
-- SPEC-START-019, SPEC-PIPE-005
check startedOnlyAfterTelemetryReady
```

SPEC-START-026's order half, which SPEC-PIPE-005 rests on too: a started deployment is not reachable without the tenant
files checked, and Check tenant files alone gives that. A Start deployment that ran straight from a session store answer
fails it.

```alloy
-- SPEC-START-026, SPEC-PIPE-005
assert startedOnlyAfterTenantFilesChecked {
  gives.TenantFilesChecked = CheckTenantFiles
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> TenantFilesChecked))
}
-- SPEC-START-026, SPEC-PIPE-005
check startedOnlyAfterTenantFilesChecked
```

SPEC-START-001: telemetry is ready before any other service is checked, so that a later failure appears in a trace as
well as in the process output. A session store checked straight from valid system configuration fails this check, though
the deployment still starts only after both. The first line holds that Check collector alone gives telemetry ready.
Operators would notice the order: a start whose collector fails says
nothing of the session store. It is kept free to change, not promised, because operators rely on the process output,
which needs no telemetry (PREETS-OPS-010).

```alloy
-- SPEC-START-001
assert telemetryReadyBeforeAnyOtherCheck {
  gives.TelemetryReady = CheckCollector
  SessionStoreAnswered not in (Evidence - Stage.gives).*(flow - (Evidence -> TelemetryReady))
}
-- SPEC-START-001
check telemetryReadyBeforeAnyOtherCheck
```

SPEC-START-008: valid system configuration is given only after telemetry has started, so a start whose telemetry
settings are valid and that stops on any other setting stops with telemetry running, and the settings it names reach
telemetry as well as the process output. The first two lines hold that Validate system configuration alone gives it,
and Start telemetry alone gives telemetry started. A
Validate system configuration that needed valid telemetry settings, or ran straight from system configuration, fails
this check, though the deployment still starts only after both. Operators would notice the order: a failure on a setting
that is not telemetry's can be found in telemetry. It is kept free to change, not promised, because operators rely on
the process output, which needs no telemetry (PREETS-OPS-010).

```alloy
-- SPEC-START-008
assert validSystemConfigurationOnlyAfterTelemetryStarted {
  gives.ValidSystemConfiguration = ValidateSystemConfiguration
  gives.TelemetryStarted = StartTelemetry
  ValidSystemConfiguration not in (Evidence - Stage.gives).*(flow - (Evidence -> TelemetryStarted))
}
-- SPEC-START-008
check validSystemConfigurationOnlyAfterTelemetryStarted
```

SPEC-START-024: logging starts before every other stage, so every failure a start reports is in the process
output, which PREETS-OPS-010 asks a failed start to be told from. The first line holds that Start logging, which
never fails, alone gives logging started. Removing every step into logging started leaves only the root reachable. A stage other than Start logging that ran straight from system configuration, such as a Validate
telemetry settings that did not wait for logging, fails this check. Operators would notice the order: a failure is
written in the format and at the level logging was started with. It is kept free to change, not promised, because
PREETS-OPS-010 already promises what operators rely on, that the process output tells what made a start fail, and starting
logging first is one way the system keeps that promise.

```alloy
-- SPEC-START-024
assert nothingBeforeLoggingStarted {
  gives.LoggingStarted = StartLogging
  (Evidence - Stage.gives).*(flow - (Evidence -> LoggingStarted)) in Evidence - Stage.gives
}
-- SPEC-START-024
check nothingBeforeLoggingStarted
```

SPEC-START-011: no part of telemetry starts, or fails to start, until telemetry's settings are valid, so a start tells
its operator that telemetry itself failed only when telemetry's settings are not at fault, and an operator with a bad
collector endpoint or headers is sent to that setting (PREETS-OPS-010 AC1). The first two lines hold that
Validate telemetry settings alone gives valid telemetry settings, and Start telemetry alone gives telemetry started. A Start telemetry that ran straight from logging started, and
so could fail on a part before an invalid telemetry setting was named, fails this check.

```alloy
-- SPEC-START-011
assert telemetryStartsOnlyAfterItsSettingsAreValid {
  gives.ValidTelemetrySettings = ValidateTelemetrySettings
  gives.TelemetryStarted = StartTelemetry
  TelemetryStarted not in (Evidence - Stage.gives).*(flow - (Evidence -> ValidTelemetrySettings))
}
-- SPEC-START-011
check telemetryStartsOnlyAfterItsSettingsAreValid
```

## Witnesses

A started deployment is reachable from system configuration, through every stage, so no claim is true only of a pipeline
that starts nothing.

```alloy
-- SPEC-PIPE-001, SPEC-PIPE-005, SPEC-START-019, SPEC-START-026, SPEC-START-001, SPEC-START-008, SPEC-START-024, SPEC-START-011
run startedDeploymentReachable { StartedDeployment in GivenSystemConfiguration.^flow }
```

## Limits

- **Reviewed, not checked:** that a stage gives its evidence only when what the evidence names holds. The checks here
  show that every path to a started deployment passes through each piece of evidence, not that Validate system
  configuration gives valid system configuration exactly when the mechanism's `valid` holds
  ([system_configuration.md](system_configuration.md)), that Validate telemetry settings gives valid telemetry settings
  exactly when no setting of telemetry's is named ([telemetry.md](telemetry.md)), nor that Start telemetry, Check
  collector, Check session store and Check tenant files give theirs exactly when telemetry started, telemetry is ready,
  the session store answered and every tenant file is valid ([result.md](result.md)). Each is for the code's stage function to show.
- **Not evidence:** what a stage judges when it stops. A failure gives no evidence, so the table cannot show that
  Validate telemetry settings judges every other setting before it stops; the [startup result](result.md) says what that
  failed start names (SPEC-CONFIG-015).
- **Reviewed, not checked:** the properties of [each container's start](#each-containers-start), SPEC-START-015 among
  them. The model draws one container's start. That the earlier deployment keeps serving when none of the new one's
  containers starts (PREETS-OPS-006 AC2) is no claim here, because whatever replaces a deployment keeps it, not a start.
- **Exhaustive.** Every signature is `one`, so the checks are exhaustive at any scope.
- **One service check after telemetry.** A stage needs one piece of evidence, so the table holds the checks between
  telemetry ready and started deployment as a chain, with one service among them. A stage that needs several pieces of evidence is not modeled.
- **Not decided:** whether the earlier deployment keeps serving when only some of the new deployment's containers start,
  which PREETS-OPS-006 leaves open; and how a deployment is replaced, retried or reverted.
- **Not evidence:** that Start deployment itself fails, with no setting, service or tenant file at fault. The
  [startup result](result.md) says what that failed start names (SPEC-START-030).
- **Not covered:** a container's health after its start, because this phase ends when the
  container starts; and whether adjacent releases read each other's session records (PREETS-OPS-013), because a start
  reads and writes none.
- **Assumed, not modeled:** a deployment keeps the system configuration it started with, as the
  [system configuration limits](system_configuration.md#limits) say.
