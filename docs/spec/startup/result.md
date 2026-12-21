---
title: Startup result
---

# Startup result: what a start gives, and the outcome of a start

A start takes the [system configuration](system_configuration.md) a deployment is given and either completes or stops. A
completed start gives a **result**: the valid system configuration it started with, and the values that configuration
gives each setting a stage uses. A start that stops gives no result: it ends as invalid system configuration, naming
every setting that makes it invalid and no value (SPEC-CONFIG-006, SPEC-CONFIG-010). The [startup pipeline](pipeline.md)
orders the stages; this file says what comes out of them, in startup's own words and without naming any request.

How a request phase takes what a result gives is not here. The [boundary](../system/start.md) opens this file and the
request phase's environment and holds that hand-over, so this file opens only files under `startup/`.

## What the model holds

The outcome of a start is a function of the system configuration alone: started exactly when the configuration is valid,
and invalid system configuration otherwise, naming what the mechanism's `named` gives. A result is what a completed start
gives, so every result holds a configuration whose outcome is started; this restates Validate system configuration
stopping the start, which the startup pipeline holds as SPEC-PIPE-001, and no check here depends on anything else.

```alloy
module startup/result
open startup/system_configuration

abstract sig StartOutcome {}
one sig Started, InvalidSystemConfiguration extends StartOutcome {}

fun outcome[c: SystemConfiguration]: one StartOutcome { valid[c] => Started else InvalidSystemConfiguration }

fun namedBy[c: SystemConfiguration]: set Setting { outcome[c] = InvalidSystemConfiguration => named[c] else none }

sig Result { configuration: one SystemConfiguration }

-- assumes SPEC-PIPE-001: only a start from valid system configuration completes
fact aResultIsOfAStartedConfiguration { all r: Result | outcome[r.configuration] = Started }

fun givenValue[r: Result, s: Setting]: lone univ { r.configuration.given[s] }
```

## Witness

A start that completes gives a result, so the fact is satisfiable. The invalid outcome needs settings to be invalid, so
the [boundary](../system/start.md#witnesses) shows it is reachable, where every contribution's settings are open.

```alloy
run aCompletedStartGivesAResult { some Result } for 3
```

## Limits

- **Exhaustive within scope.** The witness runs for 3; nothing here compares configurations.
- **Not modeled:** that a failed start reports its failure beyond the settings it names (PREETS-OPS-010), and the order
  of Start deployment and Start telemetry, as the [startup pipeline's limits](pipeline.md#limits) say.
