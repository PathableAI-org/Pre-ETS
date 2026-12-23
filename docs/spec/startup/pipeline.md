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

Its root evidence is system configuration and its final evidence is started deployment. SPEC-PIPE-001, SPEC-PIPE-003 and
SPEC-PIPE-004, whose startup halves this file holds, are in the [pipeline claims](../README.md#pipeline-claims), and
SPEC-START-001 is in the [claim map](README.md#container-start-claims).

| Stage                         | Needs                      | Gives                      | Fails with                                                                                                          | Note                                                                                      |
| ----------------------------- | -------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Validate system configuration | System configuration       | Valid system configuration | Invalid system configuration, naming every setting that makes it invalid and no value                               |                                                                                           |
| Start telemetry               | Valid system configuration | Telemetry ready            | Telemetry failed to start, naming which part failed; or service did not answer, naming the collector and the reason | With telemetry off, it starts and checks nothing                                          |
| Check session store           | Telemetry ready            | Session store answered     | Service did not answer, naming the session store and the reason                                                     | Needs telemetry ready for order only: a failure after telemetry starts appears in a trace |
| Start deployment              | Session store answered     | Started deployment         |                                                                                                                     |                                                                                           |

Failure policy: every independent failure. Stages that do not need each other's evidence all run, and every failure is
reported. Each of the first two stages is needed by everything after it, so a start stops at the first of them that
fails. Every other check needs only telemetry ready, so all of them run whatever another gives, and each failure is
reported (SPEC-START-006). Check session store is the one such check, so the table is a chain.

- **Validate system configuration** applies the [system configuration](system_configuration.md) rules to every setting,
  and the start stops there when the system configuration is invalid, naming the settings SPEC-CONFIG-006 says and no
  value (SPEC-CONFIG-010). It judges values alone and never asks what a setting names (SPEC-CONFIG-008); the two stages
  after it do the asking. What valid system configuration gives the stages after it is in the same rules. The
  composition file [system/start.md](../system/start.md) checks each stage's settings against every contribution's
  rules.
- **Start telemetry** starts sending telemetry to the collector with what valid system configuration gives, as
  [telemetry's settings](telemetry.md) say (SPEC-TELEMETRY-006), and checks that the collector accepts it.
  **Telemetry ready** means that telemetry started and its collector accepted the start's span, or that telemetry is
  off.
- **Check session store** asks the session store with the [session store's settings](session_store.md). **Session store
  answered** means that it accepted the request, as the [startup health checks](health_checks.md) say.
- **Start deployment** starts serving only once every check passed, so a container that failed a check never takes
  traffic from that start.

```alloy
module startup/pipeline
open model/pipeline

one sig SystemConfiguration, ValidSystemConfiguration, TelemetryReady, SessionStoreAnswered, StartedDeployment
  extends Evidence {}

one sig ValidateSystemConfiguration extends Stage {} { needs = SystemConfiguration and gives = ValidSystemConfiguration }
one sig StartTelemetry extends Stage {} { needs = ValidSystemConfiguration and gives = TelemetryReady }
one sig CheckSessionStore extends Stage {} { needs = TelemetryReady and gives = SessionStoreAnswered }
one sig StartDeployment extends Stage {} { needs = SessionStoreAnswered and gives = StartedDeployment }
```

## Each container's start

A deployment is one or more containers that share one system configuration, and it has no start of its own apart from
theirs. These properties relate the two:

- Each container runs the whole pipeline at each of its own starts, including one added or restarted later, because its
  permissions and network access are its own. It never relies on a check another container passed.
- A container whose start fails takes no traffic from that start and never stops another container of the deployment
  from starting or serving (PREETS-OPS-006 AC4).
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

SPEC-PIPE-001's startup half: a started deployment is not reachable without validating the system configuration. A stage
that gives a started deployment from a root other than system configuration fails it.

```alloy
-- SPEC-PIPE-001
assert startedOnlyAfterValidation {
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check startedOnlyAfterValidation
```

SPEC-PIPE-003's and SPEC-PIPE-004's startup halves: a started deployment is not reachable without a session store
answer, nor without telemetry ready. The first line of each holds that one stage alone gives the evidence, so it always
means the check ran: a stage that handed out a session store answer without asking the store fails it.

```alloy
-- SPEC-PIPE-003
assert startedOnlyAfterSessionStoreAnswered {
  gives.SessionStoreAnswered = CheckSessionStore
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> SessionStoreAnswered))
}
-- SPEC-PIPE-003
check startedOnlyAfterSessionStoreAnswered

-- SPEC-PIPE-004
assert startedOnlyAfterTelemetryReady {
  gives.TelemetryReady = StartTelemetry
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> TelemetryReady))
}
-- SPEC-PIPE-004
check startedOnlyAfterTelemetryReady
```

SPEC-START-001: telemetry goes first so that a later failure appears in a trace as well as in the process output. A
session store checked straight from valid system configuration fails this check, though the deployment still starts only
after both. Operators would notice the order: a start whose collector fails says nothing of the session store. It is
kept free to change, not promised, because operators rely on the process output, which needs no telemetry
(PREETS-OPS-010).

```alloy
-- SPEC-START-001
assert telemetryReadyBeforeAnyOtherCheck {
  SessionStoreAnswered not in (Evidence - Stage.gives).*(flow - (Evidence -> TelemetryReady))
}
-- SPEC-START-001
check telemetryReadyBeforeAnyOtherCheck
```

## Witnesses

A started deployment is reachable from system configuration, through every stage, so no claim is true only of a pipeline
that starts nothing.

```alloy
-- SPEC-PIPE-001, SPEC-PIPE-003, SPEC-PIPE-004, SPEC-START-001
run startedDeploymentReachable { StartedDeployment in SystemConfiguration.^flow }
```

## Limits

- **Reviewed, not checked:** that a stage gives its evidence only when what the evidence names holds. The checks here
  show that every path to a started deployment passes through each piece of evidence, not that Validate system
  configuration gives valid system configuration exactly when the mechanism's `valid` holds
  ([system_configuration.md](system_configuration.md)), nor that Start telemetry and Check session store give theirs
  exactly when telemetry is ready and the session store answered ([result.md](result.md)). Each is for the code's stage
  function to show.
- **Reviewed, not checked:** the properties of [each container's start](#each-containers-start). The model draws one
  container's start.
- **Exhaustive.** Every signature is `one`, so the checks are exhaustive at any scope.
- **One check after telemetry.** A stage needs one piece of evidence, so the table holds one check between telemetry
  ready and started deployment. A stage that needs several pieces of evidence is not modeled.
- **Not decided:** whether the earlier deployment keeps serving when only some of the new deployment's containers start,
  which PREETS-OPS-006 leaves open; and how a deployment is replaced, retried or reverted.
- **Not modeled:** that Start deployment itself fails, with neither a setting nor a service at fault. PREETS-OPS-010 AC3
  has the process output name which part of the start failed.
- **Not covered:** a container's health after its start (PREETS-OPS-011 AC2 and AC3).
- **Assumed, not modeled:** a deployment keeps the system configuration it started with, as the
  [system configuration limits](system_configuration.md#limits) say.
