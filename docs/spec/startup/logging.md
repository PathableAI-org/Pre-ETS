---
title: Logging settings
---

# Logging's settings

Logging's contribution to the [system configuration](system_configuration.md): the log level and the runtime mode. They
decide how the process output is written, which every stage of a start and every request writes to, so logging, not any
one feature, is these settings' setting owner, and its contribution is a shared model. The Start logging stage of the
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
  them, because it runs before any setting is judged (SPEC-START-009). What it does with a logging setting that is
  unset or invalid is its fallback, below. The fallback never makes an invalid setting valid: the validation stage that
  stops the start names it, like any other invalid setting (SPEC-CONFIG-006).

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

-- kept by each setting's value rule: a valid setting holds a value of its type
fact loggingValues {
  all c: SystemConfiguration {
    c.given[LogLevel] in LogLevelValue
    c.given[RuntimeMode] in RuntimeModeValue
  }
}

-- kept by Start logging reading both settings in every system configuration, and needing neither
fact loggingUses {
  all c: SystemConfiguration | (LogLevel + RuntimeMode) in c.used - c.required
}
```

SPEC-LOGGING-002 and SPEC-LOGGING-003: an unset logging setting never makes system configuration invalid, so a
deployment that sets neither starts, at level Info and in the JSON format. A contribution that made either setting
required fails this check.

```alloy
-- SPEC-LOGGING-002, SPEC-LOGGING-003
check unsetLoggingSettingsNeverNamed {
  all c: SystemConfiguration, s: LogLevel + RuntimeMode | c.state[s] = SettingUnset implies s not in named[c]
} for 1
```

An invalid logging setting is named, even though Start logging went on with its fallback (SPEC-CONFIG-006). A
contribution that left the logging settings unused, so that only Start logging's fallback saw them, fails this check.

```alloy
-- SPEC-CONFIG-006
check invalidLoggingSettingIsNamed {
  all c: SystemConfiguration, s: LogLevel + RuntimeMode | c.state[s] = SettingInvalid implies s in named[c]
} for 1
```

Valid system configuration with both logging settings unset, and system configuration whose log level alone is
invalid, show the facts are satisfiable and each outcome is reachable, so no check passes only because no system
configuration meets its assumption.

```alloy
-- SPEC-LOGGING-002, SPEC-LOGGING-003
run validWithLoggingUnset {
  some c: SystemConfiguration | valid[c] and c.state[LogLevel] = SettingUnset and c.given[LogLevel] = InfoLevel
    and c.state[RuntimeMode] = SettingUnset and no c.given[RuntimeMode]
} for 1
-- SPEC-CONFIG-006
run invalidLogLevelNamed {
  some c: SystemConfiguration | c.state[LogLevel] = SettingInvalid and named[c] = LogLevel
} for 1
```

## Scope

Every check and witness here runs for 1: one system configuration, Info and one value of each value type. Each check
reads one system configuration at a time and compares it with no other, so a second one adds no case. Every check is
exhaustive within this scope.

## Value rules

### Properties

SPEC-LOGGING-002 follows from the first two properties, SPEC-LOGGING-003 from the third and fourth, and SPEC-LOGGING-001
from all four. SPEC-CONFIG-004 applies them:

- The log level is one of `All`, `Fatal`, `Error`, `Warn`, `Info`, `Debug`, `Trace` and `None`, written exactly so. Any
  other set value is invalid, an empty one included, as every set setting that is empty is.
- The process output's minimum level is the log level when it is valid, and Info when it is unset or invalid. An invalid
  log level is still named and still stops the start, so a mistyped level is never quietly read as Info; Info is only
  what the process output is written at until the start stops, so that the failure is written at all.
- The runtime mode is one of `development`, `production` and `test`, lower case only. Any other set value is invalid,
  an empty one included.
- The process output is written in the pretty format when the runtime mode is `development`, and in the JSON format,
  one record a line, when it is `production` or `test`, unset or invalid. An invalid runtime mode is still named and
  still stops the start. A container that is started without a runtime mode, or with a mistyped one, writes what a
  machine reads, so the format a log pipeline expects is the one it gets unless an operator chose otherwise.
- Operators would notice the format and the fallbacks, since a log pipeline reads the process output. They are kept free
  to change, not promised, because no operations expectation yet says what format the process output has.
- Neither setting is a credential setting, and what a start names for invalid system configuration never carries their
  value either (SPEC-CONFIG-010).

### Named examples

SPEC-LOGGING-001, SPEC-LOGGING-002 and SPEC-LOGGING-003: logging's settings are independent of every other setting
owner's, so these examples take system configuration that is otherwise valid.

| Log level | Runtime mode  | Level written | Format written | Start                          | Why                                                 |
| --------- | ------------- | ------------- | -------------- | ------------------------------ | --------------------------------------------------- |
| none      | none          | Info          | JSON           | Completes                      | Neither is needed, and JSON is what a machine reads |
| `Debug`   | `development` | Debug         | Pretty         | Completes                      | Both set and valid                                  |
| `Warn`    | `production`  | Warn          | JSON           | Completes                      | Production writes JSON                              |
| none      | `test`        | Info          | JSON           | Completes                      | Test writes JSON                                    |
| `bogus`   | `production`  | Info          | JSON           | Fails, naming the log level    | Logging starts at Info so the failure is written    |
| empty     | none          | Info          | JSON           | Fails, naming the log level    | Present but empty is invalid                        |
| `debug`   | none          | Info          | JSON           | Fails, naming the log level    | The level is written exactly so                     |
| none      | `Development` | Info          | JSON           | Fails, naming the runtime mode | Lower case only, and an invalid mode writes JSON    |

## The process output and telemetry

### Properties

SPEC-LOGGING-004 follows from the first property, and SPEC-LOGGING-005 from the second:

- What a failed start must write is never left out of the process output because of the log level, whatever level it
  is, `None` included: each setting that makes system configuration invalid, each part of telemetry that failed to
  start, each service that did not answer with its reason, and that telemetry is off (SPEC-TELEMETRY-009). The log level
  decides what else is written; PREETS-OPS-010 asks for these lines, and an operator who turned the level down still
  needs to know why a start failed.
- Once logging, the part of [telemetry](telemetry.md#parts-of-telemetry), has started, every log record is written to
  the process output and also sent through telemetry, at the same minimum level. Neither replaces the other. A record
  written before then is in the process output only, and is never sent through telemetry later, so nothing is held back
  waiting for telemetry to start.
- Operators would notice that log records reach the collector as well as the process output. It is kept free to
  change, not promised, because operators rely on the process output, which works without telemetry (PREETS-OPS-010).

### Named examples

SPEC-LOGGING-004 and SPEC-LOGGING-005: each example has valid telemetry settings with telemetry on, unless its row says
otherwise.

| Log level | What happens                                    | Process output                                   | Through telemetry                  |
| --------- | ----------------------------------------------- | ------------------------------------------------ | ---------------------------------- |
| `None`    | Session store address unset                     | Names the session store address as missing       | Names it too                       |
| `None`    | Telemetry off, otherwise valid                  | Says that telemetry is off                       | Nothing, as telemetry is off       |
| `Error`   | The session store does not answer               | Names the session store and the reason           | Names them too                     |
| `Info`    | Telemetry switch `maybe`, base hostname invalid | Names the telemetry switch and the base hostname | Nothing, as telemetry cannot start |
| `Info`    | Logging, the part, fails to start               | Names logging                                    | Through tracing, not logging       |

## Limits

- **Rules, not models.** The value rules and named examples here, SPEC-LOGGING-001, SPEC-LOGGING-002 and
  SPEC-LOGGING-003 for their fallbacks, SPEC-LOGGING-004 and SPEC-LOGGING-005, are reviewed and not tool-checked, for
  tests of the code to derive from. The model tells no two values of a logging setting apart beyond Info, so the checks
  here hold only that an unset setting is never named and an invalid one always is.
- **Alloy checks are exhaustive within scope 1,** one system configuration, as [Scope](#scope) says.
- **Reviewed, not checked:** that Start logging is the stage logging's settings reach, which rests on Start logging's
  row of the [composition file](../system/start.md)'s stage table.
- **Not covered:** what the process output holds beyond what a failed start must write; what a request writes to it;
  and what any signal may carry (PREETS-SECURITY-003).
