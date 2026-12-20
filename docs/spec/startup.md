---
title: Startup pipeline
---

# Startup pipeline: which evidence each stage needs and gives when a deployment starts

This is the one pipeline every deployment passes through once, before it takes traffic, shared by every spec here. It
is stated as evidence like the [request pipeline](pipeline.md): a stage that must come after another needs something
only the earlier stage gives. Its final evidence, started deployment, is the root evidence of the request pipeline, so a
request is served only by a deployment this pipeline started.

Its root evidence is system configuration and its final evidence is started deployment. The claims about it,
SPEC-PIPE-001 and SPEC-PIPE-002, are in the [spec index](README.md#pipeline-claims). The claims about the system
configuration it validates are in the [system configuration claims](README.md#system-configuration-claims) and the
[process start claims](README.md#process-start-claims).

| Stage                         | Needs                      | Gives                      | Fails with                                                                            | Note                                                                             |
| ----------------------------- | -------------------------- | -------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Validate system configuration | System configuration       | Valid system configuration | Invalid system configuration, naming every setting that makes it invalid and no value |                                                                                  |
| Held open: start telemetry    |                            |                            |                                                                                       | Limits: telemetry judges its own settings (PREETS-OPS-010)                       |
| Held open: session store      |                            |                            | Session store unavailable, naming the service                                         | Limits: the session store answering at start (PREETS-OPS-011 AC1) is not modeled |
| Start deployment              | Valid system configuration | Started deployment         |                                                                                       |                                                                                  |

Failure policy: every independent failure. PREETS-OPS-010 AC1 asks that telemetry failing to start and the application
failing for another cause are each reported, so stages that do not need each other's evidence all run and every failure
is reported. The held-open session store stage needs valid system configuration (PREETS-OPS-011 AC1: a container whose
session store cannot answer started with valid system configuration), so it is not independent of Validate system
configuration, and only the held-open telemetry stage is independent of it.

- **Validate system configuration** applies the [system configuration](model/system_configuration.md) rules to every
  setting, and the deployment stops there when the system configuration is invalid, naming the settings SPEC-CONFIG-006
  says and no value (SPEC-CONFIG-010). It judges values alone and never asks what a setting names (SPEC-CONFIG-008).
  What valid system configuration gives the stages after it is in the same rules. The composition file
  [system/start.md](system/start.md) checks each stage's settings against every contribution's rules.
- **Start deployment** starts serving only with valid system configuration, so a deployment with invalid settings
  never takes traffic and the deployment it would replace keeps serving.

```alloy
module startup

abstract sig Evidence {}
one sig SystemConfiguration, ValidSystemConfiguration, StartedDeployment extends Evidence {}

abstract sig Stage { needs: one Evidence, gives: one Evidence }
one sig ValidateSystemConfiguration extends Stage {} { needs = SystemConfiguration and gives = ValidSystemConfiguration }
one sig StartDeployment extends Stage {} { needs = ValidSystemConfiguration and gives = StartedDeployment }

fun flow: Evidence -> Evidence { ~needs.gives }
```

## Claims

SPEC-PIPE-001: here, `flow - (Evidence -> ValidSystemConfiguration)` removes every step into valid system
configuration, so what it still reaches from system configuration is reachable without validating it, and a started
deployment must not be among it. The [request pipeline](pipeline.md) opens this file, adds its stages to this table's,
and holds the claims over the joined flow: no handler accepts evidence reachable without valid system configuration
(SPEC-PIPE-001), and a started deployment is not reachable from a selected alias (SPEC-PIPE-002).

```alloy
-- SPEC-PIPE-001
assert startedOnlyAfterValidation {
  StartedDeployment not in SystemConfiguration.^(flow - (Evidence -> ValidSystemConfiguration))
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

- **Held open: telemetry.** PREETS-OPS-010 reports a missing or malformed telemetry setting as telemetry failing to
  start, apart from the application's other system configuration, so telemetry judges its own settings, no contribution
  declares one, and no stage after Validate system configuration uses one. Its stage is held open and needs nothing
  from Validate system configuration.
- **Held open: the session store at start.** That a container whose session store cannot answer when it starts fails
  that start and takes no traffic from it (PREETS-OPS-011 AC1) is not modeled here. Its stage needs valid system
  configuration. It fails as session store
  unavailable, naming the service, and is told apart from invalid system configuration (SPEC-CONFIG-008).
- **Two modules, one flow.** The [request pipeline](pipeline.md) opens this module and extends its evidence and stages,
  so the checks in pipeline.md see both tables. Every signature is `one`, so the checks are exhaustive at any scope.
- **Assumed, not modeled:** a deployment keeps the system configuration it started with, as the
  [system configuration limits](model/system_configuration.md#limits) say.
