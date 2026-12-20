---
title: Startup pipeline
---

# Startup pipeline: which evidence each stage needs and gives when a deployment starts

This is the one pipeline every deployment passes through once, before it takes traffic, shared by every spec here. It
is stated as evidence like the [request pipeline](pipeline.md): a stage that must come after another needs something
only the earlier stage gives. Its final evidence, started deployment, is the root evidence of the request pipeline, so a
request is served only by a deployment this pipeline started.

The claim about it, SPEC-PIPE-001, is in the [spec index](README.md#pipeline-claims). The claims about the system
configuration it validates are in the [system configuration claims](README.md#system-configuration-claims) and the
[process start claims](README.md#process-start-claims).

| Stage                         | Needs                      | Gives                      | Fails with                                                                            | Note                                                                             |
| ----------------------------- | -------------------------- | -------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Validate system configuration | System configuration       | Valid system configuration | Invalid system configuration, naming every setting that makes it invalid and no value |                                                                                  |
| Held open: start telemetry    |                            |                            |                                                                                       | Limits: telemetry judges its own settings (PREETS-OPS-010)                       |
| Held open: session store      |                            |                            | Session store unavailable, naming the service                                         | Limits: the session store answering at start (PREETS-OPS-011 AC1) is not modeled |
| Start deployment              | Valid system configuration | Started deployment         |                                                                                       |                                                                                  |

Failure policy: every independent failure. Stages that do not need each other's evidence all run and every failure is
reported, so a failed start names every failing cause at once, as PREETS-OPS-010 AC1 asks.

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

SPEC-PIPE-001 is two halves, one in each pipeline. Here, `flow - (Evidence -> ValidSystemConfiguration)` removes every
step into valid system configuration, so what it still reaches from system configuration is reachable without
validating it, and a started deployment must not be among it. The [request pipeline](pipeline.md) holds the other half:
every handler accepts what a started deployment leads to.

SPEC-PIPE-002: every startup stage needs only evidence that system configuration leads to within this table, so
starting never waits on anything a request stage gives. A startup stage that needed evidence no startup stage gives,
such as a selected alias, fails the check. The [request pipeline](pipeline.md) holds the other half: no request stage
gives a started deployment.

```alloy
-- SPEC-PIPE-001
assert startedOnlyAfterValidation {
  StartedDeployment not in SystemConfiguration.^(flow - (Evidence -> ValidSystemConfiguration))
}
-- SPEC-PIPE-001
check startedOnlyAfterValidation

-- SPEC-PIPE-002
assert startNeedsOnlyStartEvidence { all s: Stage | s.needs in SystemConfiguration.*flow }
-- SPEC-PIPE-002
check startNeedsOnlyStartEvidence
```

## Witnesses

A started deployment is reachable from system configuration, so the claim is not true of a pipeline that starts nothing.

```alloy
-- SPEC-PIPE-001, SPEC-PIPE-002
run startedDeploymentReachable { StartedDeployment in SystemConfiguration.^flow }
```

## Limits

- **Held open: telemetry.** PREETS-OPS-010 reports a missing or malformed telemetry setting as telemetry failing to
  start, apart from the application's other system configuration, so telemetry judges its own settings, no contribution
  declares one, and no stage after Validate system configuration uses one. Its stage is held open and needs nothing
  from Validate system configuration.
- **Held open: the session store at start.** That a container whose session store cannot answer when it starts fails
  that start and takes no traffic from it (PREETS-OPS-011 AC1) is not modeled here. It fails as session store
  unavailable, naming the service, and is told apart from invalid system configuration (SPEC-CONFIG-008).
- **Two modules.** This pipeline and the [request pipeline](pipeline.md) are separate modules joined by the evidence
  name started deployment, which each declares. No check composes them. Every signature is `one`, so the checks are
  exhaustive at any scope.
- **Assumed, not modeled:** a deployment keeps the system configuration it started with, as the
  [system configuration limits](model/system_configuration.md#limits) say.
