---
title: Startup pipeline
---

# Startup pipeline: which evidence each stage needs and gives when a deployment starts

This is the one pipeline every deployment passes through once, before it takes traffic, shared by every spec here. It
is stated as evidence like the [request pipeline](../request/pipeline.md): a stage that must come after another needs
something only the earlier stage gives. Its final evidence, started deployment, is what the
[phase boundary](../system/start.md) takes from this phase. Started deployment joins the raw request through Receive request, a
stage the phase boundary declares because it belongs to neither phase. Separately, the phase boundary builds the request environment
from a startup result. A request is served only by a deployment this pipeline started, as the phase boundary checks.

Its root evidence is system configuration and its final evidence is started deployment. Start telemetry also gives
started telemetry, which no stage needs, as [Limits](#limits) says. The claim about it that this file holds,
SPEC-PIPE-001's half, and the claims about the system configuration it validates are in the
[claim map](README.md#claim-map).

| Stage                         | Needs                      | Gives                      | Fails with                                                                            | Note                                                                             |
| ----------------------------- | -------------------------- | -------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Validate system configuration | System configuration       | Valid system configuration | Invalid system configuration, naming every setting that makes it invalid and no value |                                                                                  |
| Held open: session store      | Valid system configuration |                            | Session store unavailable, naming the service                                         | Limits: the session store answering at start (PREETS-OPS-011 AC1) is not modeled |
| Start deployment              | Valid system configuration | Started deployment         |                                                                                       |                                                                                  |
| Start telemetry               | Valid system configuration | Started telemetry          | Telemetry failed to start, naming which part of telemetry failed                      | Limits: what needs started telemetry is not decided                              |

Failure policy: every independent failure. PREETS-OPS-010 AC1 asks that telemetry failing to start and the application
failing for another cause are each reported, so stages that do not need each other's evidence all run and every failure
is reported. Start telemetry, Start deployment and the held-open session store stage each need valid system
configuration and none needs another's evidence, so once Validate system configuration gives it, each runs and each
failure is reported. The held-open session store stage needs valid system configuration because it reaches the session
store at the address only valid system configuration gives (SPEC-CONFIG-004). Invalid system configuration, a missing or
malformed telemetry setting included, stops the start at Validate system configuration (PREETS-OPS-010).

- **Validate system configuration** applies the [system configuration](system_configuration.md) rules to every
  setting, and the deployment stops there when the system configuration is invalid, naming the settings SPEC-CONFIG-006
  says and no value (SPEC-CONFIG-010). It judges values alone and never asks what a setting names (SPEC-CONFIG-008).
  What valid system configuration gives the stages after it is in the same rules. The composition file
  [system/start.md](../system/start.md) checks each stage's settings against every contribution's rules.
- **Start deployment** starts serving only with valid system configuration, so a deployment with invalid settings
  never takes traffic and the deployment it would replace keeps serving.
- **Start telemetry** starts sending telemetry to the collector with what valid system configuration gives, as
  [telemetry's settings](telemetry.md) say (SPEC-TELEMETRY-004).

```alloy
module startup/pipeline
open model/pipeline

one sig SystemConfiguration, ValidSystemConfiguration, StartedDeployment, StartedTelemetry extends Evidence {}

one sig ValidateSystemConfiguration extends Stage {} { needs = SystemConfiguration and gives = ValidSystemConfiguration }
one sig StartDeployment extends Stage {} { needs = ValidSystemConfiguration and gives = StartedDeployment }
one sig StartTelemetry extends Stage {} { needs = ValidSystemConfiguration and gives = StartedTelemetry }
```

## Claims

SPEC-PIPE-001's startup half: here, `Evidence - Stage.gives` is every root evidence, the evidence no stage gives, and
`flow - (Evidence -> ValidSystemConfiguration)` removes every step into valid system configuration, so what it still
reaches from any root is reachable without validating it, and a started deployment must not be among it. A stage that
gives a started deployment from a root other than system configuration fails it.

```alloy
-- SPEC-PIPE-001
assert startedOnlyAfterValidation {
  StartedDeployment not in (Evidence - Stage.gives).*(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check startedOnlyAfterValidation
```

## Witnesses

A started deployment is reachable from system configuration, so the claim is not true of a pipeline that starts nothing.

```alloy
-- SPEC-PIPE-001
run startedDeploymentReachable { StartedDeployment in SystemConfiguration.^flow }
```

## Limits

- **Not decided:** what needs started telemetry, and so whether a deployment whose telemetry failed to start, with
  valid settings, takes traffic. As drawn, Start deployment does not need it, so nothing here makes that start fail.
  When Start telemetry runs relative to Start deployment and Receive request is not decided either.
- **Not modeled:** that a failed Start telemetry names which part failed (PREETS-OPS-010 AC2), and that it carries no
  credential (AC4); the table states it, and no check holds it.
- **Held open: the session store at start.** That a container whose session store cannot answer when it starts fails
  that start and takes no traffic from it (PREETS-OPS-011 AC1) is not modeled here. Its stage needs valid system
  configuration. It fails as session store
  unavailable, naming the service, and is told apart from invalid system configuration (SPEC-CONFIG-008).
- **Exhaustive.** Every signature is `one`, so the checks are exhaustive at any scope.
- **Assumed, not modeled:** a deployment keeps the system configuration it started with, as the
  [system configuration limits](system_configuration.md#limits) say.
