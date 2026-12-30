---
title: Logging settings
---

# Logging's settings

Logging's contribution to the [system configuration](system_configuration.md): the log level and the runtime mode. They
decide how the process output is written, which every stage of a start writes to, so logging, not any
one feature, is these settings' setting owner, and its contribution is a shared model. The runtime mode also says which
[environment](#the-environment) the deployment is in. The Start logging stage of the
[startup pipeline](pipeline.md) reads them before any setting is judged. Each claim's sentence is in the
[claim map](README.md#logging-claims).

## The stage that uses them

[system/start.md](../system/start.md#settings-each-stage-requires-and-uses) encodes this table as `stageUses` and checks
the settings it names against every contribution's rules; which stage they reach is [reviewed](#limits).

| Stage         | Settings                |
| ------------- | ----------------------- |
| Start logging | Log level; runtime mode |

- Start logging uses both settings in every system configuration and requires neither, so neither is ever missing.
- Start logging is the one stage that reads settings as they are written rather than as valid system configuration gives
  them, because it runs before any setting is judged (SPEC-START-024). What it does with a logging setting that is
  unset or invalid is its fallback, below. The fallback never makes an invalid setting valid: it still stops the start at a
  validation stage, like any other invalid setting (SPEC-CONFIG-004).

## The settings in the model

Logging owns two settings. Both are optional, used in every system configuration and depend on no other setting. The
log level defaults to Info. The runtime mode has no default: an unset runtime mode is given as absent, and Start
logging's fallback for it is the JSON format. The model tells no two values of either setting apart, other than Info,
the log level's default. This contribution constrains `required`, `used` and `given` of the system configuration for its
own settings only.

```alloy
module startup/logging
open startup/system_configuration

one sig LoggingOwner extends Owner {}

sig LogLevelValue {}
one sig InfoLevel extends LogLevelValue {}
sig RuntimeModeValue {}

one sig LogLevel extends Setting {} {
  owner = LoggingOwner and no dependsOn and default = InfoLevel
}
one sig RuntimeMode extends Setting {} {
  owner = LoggingOwner and no dependsOn and no default
}

-- SPEC-CONFIG-004: kept by each setting's value rule: a valid setting holds a value of its type
fact loggingValues {
  all c: SystemConfiguration {
    c.given[LogLevel] in LogLevelValue
    c.given[RuntimeMode] in RuntimeModeValue
  }
}

-- SPEC-CONFIG-004: kept by Start logging reading both settings in every system configuration, and needing neither
fact loggingUses {
  all c: SystemConfiguration | (LogLevel + RuntimeMode) in c.used - c.required
}
```

Whether a logging setting that is unset or invalid makes system configuration invalid is read from Start logging's row of the
[composition file](../system/start.md#settings-each-stage-requires-and-uses)'s stage table, which checks it against these
facts (SPEC-CONFIG-004), so this file holds no check of its own.

Valid system configuration with both logging settings unset, and system configuration whose log level alone is
invalid, show the facts are satisfiable and each outcome is reachable.

```alloy
-- SPEC-LOGGING-002, SPEC-LOGGING-003
run validWithLoggingUnset {
  some c: SystemConfiguration | valid[c] and c.state[LogLevel] = SettingUnset and c.given[LogLevel] = InfoLevel
    and c.state[RuntimeMode] = SettingUnset and no c.given[RuntimeMode]
} for 1
-- SPEC-CONFIG-004
run invalidLogLevelAtFault {
  some c: SystemConfiguration | c.state[LogLevel] = SettingInvalid and atFaultIn[c] = LogLevel
} for 1
```

## Scope

Every witness here runs for 1: one system configuration, Info as the one log level value, so no valid log level other
than Info exists in any instance, and one runtime mode value. Each witness reads one system configuration, so a second
one adds no case.

## Value rules

### Properties

SPEC-LOGGING-002 follows from the rules for the log level, SPEC-LOGGING-003 from the rules for the runtime mode and the
format, and SPEC-LOGGING-001 from their fallbacks together. SPEC-CONFIG-004 applies them:

- The log level is one of `All`, `Fatal`, `Error`, `Warn`, `Info`, `Debug`, `Trace` and `None`, written exactly so. Any
  other set value is invalid.
- The process output's minimum level is the log level when it is valid, and Info when it is unset. While a start
  whose log level is invalid runs on to the validation stage that stops it, the records it writes on the way are written
  at Info. That stage stops the start, so a mistyped level is never quietly read as Info.
- Info is the default because it shows what a container did without the detail meant for finding a fault, which would bury
  it and cost more to keep. Operators would notice the default. It is not promised, because the lines operators rely on
  are written at any log level.
- The runtime mode is one of `development`, `production` and `test`, lower case only. Any other set value is invalid.
- The process output is written in the pretty format when the runtime mode is `development`, and in the JSON format,
  one record a line, when it is `production` or `test`, unset or invalid. An invalid runtime mode still stops the start. A container that is started without a runtime mode, or with a mistyped one, writes what a
  machine reads, so the format a log pipeline expects is the one it gets unless an operator chose otherwise.
- Operators would notice the format and the fallbacks, since a log pipeline reads the process output. They are kept free
  to change, not promised, because no operations expectation says what format the process output has.
- A start whose logging failed would have nowhere to report why, so Start logging has a fallback for every value
  (SPEC-LOGGING-001). Operators would
  notice a start stopped by its logging. It is kept free to change, not promised, because PREETS-OPS-010 promises what a
  failed start tells an operator, not that this stage cannot fail.

### Named examples

SPEC-LOGGING-001, SPEC-LOGGING-002 and SPEC-LOGGING-003: logging's settings are independent of every other setting
owner's, so these examples take system configuration that is otherwise valid.

| Log level | Runtime mode  | Level written | Format written | Start     | Why                                                 |
| --------- | ------------- | ------------- | -------------- | --------- | --------------------------------------------------- |
| none      | none          | Info          | JSON           | Completes | Neither is needed, and JSON is what a machine reads |
| `Debug`   | `development` | Debug         | Pretty         | Completes | Both set and valid                                  |
| `Warn`    | `production`  | Warn          | JSON           | Completes | Production writes JSON                              |
| none      | `test`        | Info          | JSON           | Completes | Test writes JSON                                    |
| `bogus`   | `production`  | Info          | JSON           | Fails     | Records before the start stops are written at Info  |
| empty     | none          | Info          | JSON           | Completes | Empty is unset                                      |
| `debug`   | none          | Info          | JSON           | Fails     | The level is written exactly so                     |
| none      | `Development` | Info          | JSON           | Fails     | Lower case only, and an invalid mode writes JSON    |

## The environment

### Properties

SPEC-CONFIG-031 follows from these properties:

- The deployment is in a local development environment when the runtime mode is set to `development`, and in a deployed
  environment when it is anything else: `production`, `test`, unset or invalid. So system configuration always says one
  of the two, and nothing else about the deployment decides which.
- Only a local development environment lets a credential travel unencrypted to another machine, so an operator has to ask
  for it in so many words. A runtime mode that was left out or mistyped gives the stricter rules of a deployed
  environment, never the looser ones.
- `test` gives a deployed environment, so that what is tested is what a deployment does.
- An invalid runtime mode makes system configuration invalid by itself. The settings whose rules read the environment are
  still judged, by the rules of a deployed environment, so an address those rules refuse is invalid as well. A start may
  tell the error of either, as for any two invalid settings.
- The environment is read from the runtime mode and not from a setting of its own, so that no two settings can disagree
  about whether a deployment is for development.
- Operators and developers would notice which environment a runtime mode gives: a developer who leaves it unset is
  refused an unencrypted address on another machine. It is kept free to change, not promised, because a later version may
  give the environment a setting of its own.

### Named examples

SPEC-CONFIG-031: each example is otherwise valid. The session store address is `redis://store.example.test`, which is
neither encrypted nor on a loopback host, and with telemetry off no other setting reads the environment.

| Runtime mode   | Environment       | At fault                            | Why                                        |
| -------------- | ----------------- | ----------------------------------- | ------------------------------------------ |
| `development`  | Local development | none                                | The one value that says so                 |
| `production`   | Deployed          | Session store address               | Not `development`                          |
| `test`         | Deployed          | Session store address               | Not `development`                          |
| none           | Deployed          | Session store address               | A missing value never loosens a rule       |
| empty          | Deployed          | Session store address               | Empty is unset                             |
| `Development`  | Deployed          | Runtime mode, session store address | Lower case only, so it is an invalid value |
| ` development` | Deployed          | Runtime mode, session store address | Whitespace makes a value invalid           |

With `rediss://store.example.test` instead, only the runtime mode is at fault, in the last two rows.

## The process output and telemetry

### Properties

SPEC-LOGGING-006 follows from the second property. The first says what the claims on the process output mean for the log
level:

- What PREETS-OPS-010 asks the process output for is never left out of it because of the log level, whatever level it
  is, `None` included: which stage of a start failed and its error, that telemetry is off, and that telemetry cannot be
  delivered. The log level decides what else is written. An operator who turned the level down still needs to know what
  made a start fail and whether telemetry runs. No claim of its own says so, because SPEC-START-036, SPEC-TELEMETRY-010
  and SPEC-TELEMETRY-011 say what the output always holds, at any log level.
- From when log export, the [part of telemetry](telemetry.md#parts-of-telemetry) that sends log records, has started until
  the container stops, every
  log record the process output gets is also sent through telemetry, the lines the first property keeps included.
  Neither replaces the other: the process output works when telemetry
  does not, and telemetry shows a record beside the trace it belongs to. Sending the same records to both means neither has
  to be checked for what the other lacks. A record written before then is in the process output only, and is never sent through
  telemetry later, so nothing is held back waiting for telemetry to start.
- Operators would notice that log records reach the collector as well as the process output. It is kept free to
  change, not promised, because operators rely on the process output, which works without telemetry (PREETS-OPS-010).

### Named examples

SPEC-LOGGING-006, and SPEC-START-036 and SPEC-TELEMETRY-011 at each log level: each example has valid telemetry settings
with telemetry on, unless its row says otherwise.

| Log level | What happens                   | Process output                              | Through telemetry                   |
| --------- | ------------------------------ | ------------------------------------------- | ----------------------------------- |
| `None`    | A required setting unset       | Tells that validating the settings failed   | Tells it too, as the record is kept |
| `None`    | Telemetry off, otherwise valid | Says that telemetry is off                  | Nothing, as telemetry is off        |
| `None`    | One tenant file is malformed   | Tells that the tenant file check failed     | Tells it too, as the record is kept |
| `Error`   | A service does not answer      | Tells that the check of that service failed | Tells it too                        |
| `Info`    | A telemetry setting invalid    | Tells that validating the settings failed   | Nothing, as telemetry cannot start  |
| `Info`    | Log export fails to start      | Tells that starting telemetry failed        | Through tracing, not log export     |

## Limits

- **Rules, not models.** The value rules and named examples here and SPEC-LOGGING-001 to SPEC-LOGGING-003 are reviewed
  and not tool-checked, for tests of the code to derive from. The model tells no two values of a logging setting apart
  beyond Info. That a logging setting is never missing and stops the start when invalid is checked in the composition file.
- **Not modeled: one run over time.** SPEC-LOGGING-006 is about the records of one run before and after log export
  starts. A model of it would say that a record written after that moment is sent, which is the rule itself, because
  no design step comes between writing a record and sending it that a wrong order could break. So this claim is reviewed
  against its property and examples, not checked.
- **Witnesses run for 1,** one system configuration, as [Scope](#scope) says.
- **Not covered:** what a runtime mode of `development` changes beyond the process output's format and the
  [environment](#the-environment). Whoever sets it on a deployment that serves real users gets the rules of a local
  development environment, and nothing here detects that.
- **Not modeled:** the environment. The model tells no two runtime modes apart, and SPEC-CONFIG-031 is a rule for one
  value, reviewed and not tool-checked, for tests of the code to derive from.
- **Beyond the start.** The level and format Start logging fixes go on governing the process output once the deployment
  is started and running, which no phase models. The line that telemetry cannot deliver to its collector is written by
  a running process, so SPEC-TELEMETRY-010 and the first property of [the process output and
  telemetry](#the-process-output-and-telemetry) state it as rules and nothing here models it.
- **Reviewed, not checked:** that Start logging is the stage logging's settings reach, which rests on Start logging's
  row of the [composition file](../system/start.md)'s stage table.
- **Not covered:** what a request writes to the process output, which the same level and format govern though no claim
  here or in the request phase reads them; whether a record an operations expectation relies on, such as a request's
  diagnostics, is ever a log record the level can drop; and what telemetry and logs may carry, which SPEC-SYS-003 says
  for every part of the system.
