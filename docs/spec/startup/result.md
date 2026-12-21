---
title: Startup result
---

# Startup result: what a completed start gives, and the outcome of Validate system configuration

A start takes the [system configuration](system_configuration.md) a deployment is given and either completes or stops. A
completed start gives a **result**: the valid system configuration it started with, and the values that configuration
gives each setting a stage uses. A start that stops at Validate system configuration gives no result: it ends as invalid
system configuration, naming every setting that makes it invalid and no value (SPEC-CONFIG-006, SPEC-CONFIG-010). The
[startup pipeline](pipeline.md) orders the stages; this file says what comes out of them, in startup's own words and
without naming any request.

How a request phase takes what a result gives is not here. The [phase boundary](../system/start.md) opens this file and the
request phase's environment and holds that hand-over, so this file opens only files under `startup/`.

## What the model holds

The outcome of Validate system configuration is a function of the system configuration alone: valid exactly when the
configuration is valid, and invalid system configuration otherwise, naming what the mechanism's `named` gives. A result
is what a completed start gives, so every result holds a valid system configuration.

```alloy
module startup/result
open startup/system_configuration

abstract sig ValidationOutcome {}
one sig Validated, InvalidSystemConfiguration extends ValidationOutcome {}

fun outcome[c: SystemConfiguration]: one ValidationOutcome { valid[c] => Validated else InvalidSystemConfiguration }

sig Result { configuration: one SystemConfiguration }

-- kept by Validate system configuration stopping an invalid start
fact aResultIsOfAValidConfiguration { all r: Result | outcome[r.configuration] = Validated }

fun givenValue[r: Result, s: Setting]: lone univ { r.configuration.given[s] }
```

## Witness

A start that completes gives a result, so the fact is satisfiable and the Validated outcome is reachable. One result
and its configuration show the fact is satisfiable, so the witness runs for 1. The invalid outcome needs settings to be invalid,
so the [phase boundary](../system/start.md#witnesses) shows it is reachable, where every contribution's settings are open.

```alloy
-- the fact is satisfiable: the Validated outcome is reachable
run aCompletedStartGivesAResult { some Result } for 1
```

## Limits

- **Scope:** the witness runs for 1: one result and its configuration show the fact is satisfiable.
- **Assumed, not modeled:** only a start that passed Validate system configuration gives a result.
- **Not modeled:** that a start from valid system configuration can still fail. It fails as session store unavailable,
  naming the service (PREETS-OPS-011 AC1, held open), or, not decided, as telemetry failed to start, as the
  [startup pipeline's limits](pipeline.md#limits) say. This file models only the outcome of Validate system
  configuration, which is a function of the system configuration.
- **Not modeled:** that a failed start reports its failure beyond the settings it names (PREETS-OPS-010), and the order
  of Start deployment and Start telemetry, as the [startup pipeline's limits](pipeline.md#limits) say.
