---
title: Telemetry settings
---

# Telemetry's settings

Telemetry's contribution to the [system configuration](system_configuration.md): the telemetry switch, the collector
endpoint and the collector headers. Every feature emits telemetry, so telemetry, not any one feature, is these settings'
setting owner, and its contribution is a shared model. They are judged before every other owner's settings, and valid
telemetry settings give them to the Start telemetry stage of the [startup pipeline](pipeline.md), whatever any other
setting holds. Telemetry also says that the collector endpoint is where the
[startup health checks](health_checks.md) find the collector. Each claim's sentence is in the [claim map](README.md#telemetry-claims).

## The stage that uses them

[system/start.md](../system/start.md#settings-each-stage-requires-and-uses) encodes this table as `stageRequires` and
`stageUses` and checks the settings it names against every contribution's rules; which stage they reach is
[reviewed](#limits).

| Stage           | Settings                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------- |
| Start telemetry | Telemetry switch; with telemetry on, collector endpoint, and collector headers once the endpoint gives a value |

- Start telemetry reads the telemetry switch in every system configuration. With telemetry on it requires the collector
  endpoint, because there is nowhere to send telemetry without one, and uses the collector headers once the endpoint gives a value.
  With telemetry off it uses neither.

## The settings in the model

Telemetry owns three settings. The telemetry switch is optional and used in every system configuration, and defaults to
on. The collector endpoint depends on it and has no default: with telemetry on, the endpoint is required; with telemetry
off, or while the switch gives no value, it is neither required nor used. The collector headers depend on the switch and
on the endpoint and have no default: they are optional and used once telemetry is on and the endpoint gives a value, and
neither required nor used otherwise. The model tells apart the switch's two values, which decide what is required, and no two values of the
other settings. This contribution constrains `required`, `used` and `given` of the system configuration for its own
settings only.

```alloy
module startup/telemetry
open startup/system_configuration
open startup/health_checks
open health_check/collector

one sig TelemetryOwner extends Owner {}

abstract sig TelemetrySwitchValue {}
one sig SwitchedOn, SwitchedOff extends TelemetrySwitchValue {}
sig CollectorEndpointValue {}
sig CollectorHeadersValue {}

one sig TelemetrySwitch extends Setting {} {
  owner = TelemetryOwner and no dependsOn and default = SwitchedOn
}
one sig CollectorEndpoint extends Setting {} {
  owner = TelemetryOwner and dependsOn = TelemetrySwitch and no default
}
one sig CollectorHeaders extends Setting {} {
  owner = TelemetryOwner and dependsOn = TelemetrySwitch + CollectorEndpoint and no default
}

pred telemetryOn[c: SystemConfiguration] { c.given[TelemetrySwitch] = SwitchedOn }
pred telemetryOff[c: SystemConfiguration] { c.given[TelemetrySwitch] = SwitchedOff }

-- what Validate telemetry settings judges: no setting of telemetry's makes system configuration invalid
pred telemetrySettingsValid[c: SystemConfiguration] { no atFaultIn[c] & owner.TelemetryOwner }

-- SPEC-TELEMETRY-006: kept by each setting's value rule: a valid setting holds a value of its type
fact telemetryValues {
  all c: SystemConfiguration {
    c.given[TelemetrySwitch] in TelemetrySwitchValue
    c.given[CollectorEndpoint] in CollectorEndpointValue
    c.given[CollectorHeaders] in CollectorHeadersValue
  }
}

-- SPEC-TELEMETRY-005, SPEC-TELEMETRY-014: kept by Start telemetry reading the switch and, with telemetry on, needing where to send telemetry, and the headers
-- once the endpoint gives a value
fact telemetryRequiresAndUses {
  all c: SystemConfiguration {
    TelemetrySwitch in c.used - c.required
    CollectorEndpoint in c.required iff telemetryOn[c]
    CollectorEndpoint in c.used iff telemetryOn[c]
    CollectorHeaders not in c.required
    CollectorHeaders in c.used iff (telemetryOn[c] and some c.given[CollectorEndpoint])
  }
}

-- SPEC-START-019, SPEC-START-020: kept by Check collector sending the harmless request to the collector endpoint, so the collector is configured
-- exactly when telemetry is on
fact collectorIsAtItsEndpoint { ServiceAddresses.addressOf[CollectorService] = CollectorEndpoint }
```

SPEC-TELEMETRY-005: only an operator who turned telemetry off runs a deployment with nowhere to send its telemetry. The
check reads the state the operator left the settings in, so it fails for a contribution that made the endpoint optional,
one that defaulted the switch to off, and one that read an invalid switch as off.

```alloy
-- SPEC-TELEMETRY-005
check unsetEndpointOnlyWhenSwitchedOff {
  all c: SystemConfiguration | (valid[c] and c.state[CollectorEndpoint] = SettingUnset)
    implies (c.state[TelemetrySwitch] = SettingValid and telemetryOff[c])
} for 1
```

SPEC-TELEMETRY-006: telemetry sends a collector only what an operator set, so a collector that asks for no headers is
never sent any, and headers an operator set always reach it. The check holds that valid system configuration with
telemetry on always gives the endpoint, and gives collector headers exactly when they are set. A contribution that gave
the headers a default, or dropped headers that are set, fails this check. It reads telemetry's settings alone, so it
holds whatever any other setting holds, as Start telemetry runs before the rest is judged. Which stage these settings
reach is [reviewed, not checked](#limits).

```alloy
-- SPEC-TELEMETRY-006
check givenOnlyWhatIsSet {
  all c: SystemConfiguration | (telemetrySettingsValid[c] and telemetryOn[c]) implies {
    c.state[CollectorEndpoint] = SettingValid and some c.given[CollectorEndpoint]
    some c.given[CollectorHeaders] iff c.state[CollectorHeaders] = SettingValid
  }
} for 1
```

SPEC-TELEMETRY-014: with telemetry off, whatever the collector's settings hold is ignored, so an operator turns
telemetry off by changing one setting and leaves the others as they are. A contribution that still judged a malformed
endpoint, or still gave the headers, fails this check.

```alloy
-- SPEC-TELEMETRY-014, SPEC-CONFIG-020, SPEC-START-020
check switchedOffIgnoresTheCollectorSettings {
  all c: SystemConfiguration | telemetryOff[c] implies {
    no (CollectorEndpoint + CollectorHeaders) & atFaultIn[c]
    no c.given[CollectorEndpoint + CollectorHeaders]
  }
} for 1
```

SPEC-TELEMETRY-008: telemetry is never off by accident, because a deployment that runs unobserved looks like one whose
telemetry is broken. A contribution that defaulted the switch to off, or read an unusable one as off, fails this check.

```alloy
-- SPEC-TELEMETRY-008
check neverOffUnlessSwitchedOff {
  all c: SystemConfiguration | c.state[TelemetrySwitch] != SettingValid implies not telemetryOff[c]
} for 1
```

Valid system configuration with telemetry on, without headers and with them, and with telemetry off while the
collector's settings are unset or invalid, show the facts are satisfiable and each outcome is reachable, so no check
passes only because no system configuration meets its assumption.

```alloy
-- SPEC-TELEMETRY-006, SPEC-TELEMETRY-008
run validWithoutHeaders {
  some c: SystemConfiguration | valid[c] and c.state[TelemetrySwitch] = SettingUnset and telemetryOn[c]
    and c.state[CollectorHeaders] = SettingUnset and no c.given[CollectorHeaders]
} for 1
-- SPEC-TELEMETRY-006
run validWithHeaders {
  some c: SystemConfiguration | valid[c] and some c.given[CollectorHeaders]
} for 1
-- SPEC-TELEMETRY-005
run validWithNoEndpoint {
  some c: SystemConfiguration | valid[c] and c.state[CollectorEndpoint] = SettingUnset
} for 1
-- SPEC-TELEMETRY-014
run validWithIgnoredCollectorSettings {
  some c: SystemConfiguration | valid[c] and telemetryOff[c]
    and c.state[CollectorEndpoint] = SettingInvalid and c.state[CollectorHeaders] = SettingInvalid
} for 1
```

## Scope

Every check and witness here runs for 1: one system configuration, both values of the telemetry switch, and one value of
each other value type. Each check reads one system configuration at a time and compares it with no other, so a second
one adds no case. The model tells no two endpoints or headers apart, and every check asks only whether one is given, so
a second value adds no case either. Every check is exhaustive within this scope.

## The collector's startup health check

The [collector](../health_check/collector.md) defines its own harmless request, what it accepts and its error conditions,
and the [startup health checks](health_checks.md) say when a start makes that request. These rules are a start's own:

- The span a start sends is the one that records this container's start.
- With telemetry off, no collector is configured, so none is checked (SPEC-START-020).

SPEC-SYS-003: each example is a failed start with telemetry on and the collector headers set, whose
error repeats the endpoint and the headers. What the start reports carries none of the values under Never carries, in the process
output or through telemetry, with one exception: an attribute of a span, or of an event recorded on one, may hold the
endpoint as written. The headers appear nowhere.

| Collector endpoint                    | What fails          | Stage told      | Never carries                                 |
| ------------------------------------- | ------------------- | --------------- | --------------------------------------------- |
| `https://collector.example.test:4318` | The collector       | Check collector | `4318`, the headers; it may show the hostname |
| `https://collector.example.test`      | A part of telemetry | Start telemetry | The headers; it may show the hostname         |

## Parts of telemetry

Telemetry has four **parts**: tracing, log export, metrics and instrumentation. They share the three settings, so valid
telemetry settings give all four what they need, and an invalid telemetry setting stops all four from starting.

### Properties

SPEC-START-010 follows from the first property:

- Each part starts on its own, so whatever started can still report the failed start. A part that fails to start leaves no part that started without what it needs, because
  no part needs another to start. Operators would notice what a failed start leaves in telemetry. It is kept free to
  change, not promised, because PREETS-OPS-010 asks only for the process output.
- A start one of whose parts failed is a failed start whose outcome is telemetry failed to start. It judges no setting
  beyond telemetry's and checks no service, and tells the error of a part that failed, as the
  [startup result](result.md#what-a-start-writes-to-the-process-output) says (SPEC-START-036).

### Named examples

SPEC-START-010: each example has valid telemetry settings with telemetry on, and one invalid setting that is not telemetry's.

| Parts that fail to start | Outcome                      | What can carry the failure                 |
| ------------------------ | ---------------------------- | ------------------------------------------ |
| Tracing                  | Telemetry failed to start    | The process output and log export          |
| Log export               | Telemetry failed to start    | The process output and tracing             |
| Tracing, log export      | Telemetry failed to start    | The process output alone                   |
| Metrics                  | Telemetry failed to start    | The process output, tracing and log export |
| none                     | Invalid system configuration | The process output, tracing and log export |

## Telemetry of a failed start

- When a start fails after Start telemetry, on its system configuration, on a part of telemetry or on a check, the
  container sends the telemetry the parts that started hold before it exits, and waits at most the **failed start send limit**, 3 seconds, for the collector to accept it (SPEC-START-017). It never checks the collector first. A trace of the failed start
  is why telemetry starts before the rest of the system configuration is judged, and the limit keeps a collector lost in
  between from holding up the exit.
- Operators would notice how long a failed start takes to end. The limit is kept free to change, not promised, because the
  value is a starting choice and not a measured one.
- Operators would notice whether a failed start has a trace. It is kept free to change, not promised, because they rely
  on the process output, which works without telemetry (PREETS-OPS-010).
- What that telemetry carries is held to SPEC-SYS-003, as every signal is.

## The service name

SPEC-TELEMETRY-019 follows from these properties:

- The service name is fixed in the application and is not a setting, because every container runs the same application and
  an operator has nothing to choose.
- Traces, logs and metrics all carry it, whichever telemetry part sends them, so one search finds everything a container
  sent.
- The variables that telemetry tools commonly read a sender's name and other attributes from, `OTEL_SERVICE_NAME` and
  `OTEL_RESOURCE_ATTRIBUTES`, are ignored like every variable
  [no contribution declares](system_configuration.md#every-setting-a-stage-uses). They never change the name, add nothing
  to telemetry and never make system configuration invalid.
- Operators would notice the name, since they search telemetry by it, and that attributes they set are ignored. Both are
  kept free to change, not promised, because no operations expectation says what telemetry is searched by.

SPEC-TELEMETRY-019: each example has valid system configuration, with telemetry on, and every service answers.

| Environment variable                                             | Start     | Service name       | Why                                           |
| ---------------------------------------------------------------- | --------- | ------------------ | --------------------------------------------- |
| Neither variable                                                 | Completes | `pre-ets-frontend` | No setting is missing                         |
| `OTEL_SERVICE_NAME` empty                                        | Completes | `pre-ets-frontend` | It is ignored                                 |
| `OTEL_SERVICE_NAME` set to `another-service`                     | Completes | `pre-ets-frontend` | It is ignored                                 |
| `OTEL_RESOURCE_ATTRIBUTES` set to `service.name=another-service` | Completes | `pre-ets-frontend` | It is ignored                                 |
| `OTEL_RESOURCE_ATTRIBUTES` set to `team=a`                       | Completes | `pre-ets-frontend` | It is ignored, so telemetry carries no `team` |
| `OTEL_RESOURCE_ATTRIBUTES` set to `%%%`                          | Completes | `pre-ets-frontend` | It is ignored, so its value is never judged   |

## Telemetry that is not delivered

SPEC-TELEMETRY-010 follows from the first property, and SPEC-TELEMETRY-017 from the second and third:

- A running container whose collector no longer accepts its telemetry says so in the process output, whatever the cause: a
  collector that cannot be reached, one that refuses the headers and one that replies in any other way look the same to an
  operator who finds nothing in telemetry (PREETS-OPS-010 AC3). It says so only then, so an operator who reads
  it knows that telemetry is lost.
- The container goes on serving for as long as the collector is lost. No request is refused or
  answered differently because telemetry was not delivered, though an answer may take longer.
- The container holds a limited amount of telemetry that waits to be delivered and drops what does not fit, so a long loss
  never uses up its memory. How much it holds is not set here.
- Any detail it gives is held to SPEC-SYS-003, as all process output is.

| What happens while the container runs               | Process output                          | Requests                                 |
| --------------------------------------------------- | --------------------------------------- | ---------------------------------------- |
| The collector's machine is shut down                | Says that telemetry cannot be delivered | Answered as before                       |
| The collector refuses the headers it accepted       | Says that telemetry cannot be delivered | Answered as before                       |
| The collector accepts connections and never replies | Says that telemetry cannot be delivered | Answered as before, perhaps later        |
| The collector stays lost for days                   | Says that telemetry cannot be delivered | Answered as before; telemetry is dropped |
| The collector accepts everything                    | Says nothing of it                      | Answered                                 |

## Value rules

### Properties

SPEC-TELEMETRY-005 and SPEC-TELEMETRY-008 follow from the first two properties, SPEC-TELEMETRY-011 from the third,
SPEC-TELEMETRY-012 and SPEC-TELEMETRY-018 from the fourth, SPEC-CONFIG-024 from the sixth, SPEC-TELEMETRY-015 and
SPEC-TELEMETRY-016 from the seventh, and SPEC-CONFIG-028 and SPEC-CONFIG-030 from the fifth. SPEC-CONFIG-004 applies them:

- The telemetry switch holds one of two values, on and off, and is on unless it is set to off. It is written `true` to
  turn telemetry off and `false` to leave it on. Any other set value is invalid, so a mistyped switch stops the start rather than leaving the operator to guess which
  way it was read. Like every setting, it is fixed for the deployment's lifetime.
- The collector endpoint is required with telemetry on and has no default. Telemetry is how an operator
  usually sees a running deployment, so a deployment never starts with nowhere to send it unless its operator chose
  that, and a default endpoint would only hide a missing setting.
- Telemetry off is meant for local development and test environments, which may have no collector. Nothing stops a
  deployment that serves real users from running with it off, so the process output of every start with telemetry off
  says that it is off, no other start says so, and an operator never takes a silent deployment for one whose telemetry is broken
  (PREETS-OPS-010 AC4).
- A collector endpoint is an absolute URL that names a host. A value that names no host, such as a path alone, or has a
  scheme other than `http` or `https`, is invalid. The endpoint has no query string or fragment that is not empty. A path
  is allowed. It is [judged by the URL it parses to](system_configuration.md#how-settings-are-written). A scheme the
  container cannot send telemetry over would only fail later, and telemetry is sent to paths under the endpoint, which a
  query string or fragment would break. Operators would notice which schemes, query strings and fragments are
  refused. That is kept free to change, not promised, because a later version may send telemetry another way.
- The collector headers are a [credential setting sent to a service](system_configuration.md#how-settings-are-written)
  at the collector endpoint, so in a deployed environment set headers with an `http://` endpoint are invalid unless the
  endpoint's host is a loopback host (SPEC-CONFIG-028). In a [local development
  environment](system_configuration.md#how-settings-are-written) they are valid with an `http://` endpoint on any host
  (SPEC-CONFIG-030), so a developer can use any collector without setting up TLS. That is kept free to change for the
  [reason every contribution shares](system_configuration.md#how-settings-are-written). The headers are judged once the endpoint gives a value, and the endpoint never becomes
  invalid because of them. An IPv6 host is written in brackets, as in any URL.
- The collector endpoint is the [address of an external service](system_configuration.md#how-settings-are-written), so one
  with a user name or password is invalid (SPEC-CONFIG-024). The collector headers are telemetry's credential setting.
- The collector headers are optional, so a collector that asks for no headers needs none. Set collector headers are a
  list of one or more pairs separated by commas, each written `name=value`. The first `=` in a pair ends its name, so a
  value may hold `=`. A plain space in a value may be written as it is or percent-encoded, and a comma inside a value is
  always written `%2C`. Names and values are percent-decoded, and a pair whose percent-encoding is malformed is invalid.
  Each pair's name, once decoded, is not empty and holds only the characters an HTTP header name may hold: the letters
  `A` to `Z` and `a` to `z`, the digits `0` to `9`, and ``!#$%&'*+-.^_`|~``. Each pair's value, once decoded, is one an
  HTTP header value may be: it neither begins nor ends with a space or a tab, and holds no control character, U+0000 to
  U+001F or U+007F, other than a tab. It also holds only ASCII characters, whether a character beyond ASCII is written
  as it is or percent-encoded. Most of those cannot be sent in a header, and HTTP does not say how a collector reads the
  few that can, such as `é`. When pairs repeat a name, the last of them gives the header's value, so a pair added at the
  end replaces an earlier one. Names that differ only in case are the same name, as in any HTTP header. The collector
  headers are not used exactly as given, so leading or trailing whitespace in the setting makes it invalid; a plain
  space may stand inside a pair. Whitespace here is every Unicode space separator, such as a plain space or a no-break
  space, and U+0009 to U+000D, U+2028, U+2029 and U+FEFF. Any other set value is invalid. A header cannot be sent
  without a name, or with a name or a value a header cannot carry, a value beyond ASCII might not reach the collector as
  it was meant, and malformed percent-encoding gives no one value to send, so such a pair is a mistake in the setting.
  Refusing it at the start tells an operator so, where ignoring it could leave the collector refusing telemetry for a
  reason nobody can see. Operators would notice that a list with no pair, a pair whose name is empty or holds a
  character a header name cannot hold, a pair whose value a header cannot carry or holds a character beyond ASCII, or a
  pair whose percent-encoding is malformed is refused, which pair a repeated name takes its value from, and how the
  pairs are written, since they write the headers. All are kept free to change, not promised, because how a collector
  wants its headers sent may change.
- The collector headers are a credential setting, so no output ever carries their value (SPEC-SYS-003). None of telemetry's settings is judged by whether the collector answers or accepts it
  (SPEC-CONFIG-008).

### Named examples

SPEC-TELEMETRY-012, SPEC-TELEMETRY-018 and SPEC-CONFIG-024: whether a collector endpoint is valid is independent of every other setting owner's settings, so these examples take a
configuration that is otherwise valid, with the telemetry switch and the collector headers unset.

| Collector endpoint                           | Valid? | Why                                               |
| -------------------------------------------- | ------ | ------------------------------------------------- |
| `https://collector.example.test`             | Yes    | An absolute URL with a host                       |
| `https://collector.example.test:4318`        | Yes    | A host and a port                                 |
| `https://collector.example.test/otlp`        | Yes    | A path after the host                             |
| `https://collector.example.test?`            | Yes    | An empty query is none                            |
| `collector.example.test:4318`                | No     | Not a collector scheme, and no host               |
| `/telemetry`                                 | No     | A path alone names no host                        |
| `https://`                                   | No     | A scheme alone names no host                      |
| `https://user:secret@collector.example.test` | No     | An endpoint never carries a user name or password |
| `https://user@collector.example.test`        | No     | Not even a user name alone                        |
| `ftp://collector.example.test`               | No     | The scheme is `http` or `https`                   |
| `https://collector.example.test?x=1`         | No     | No query string                                   |
| `https://collector.example.test#top`         | No     | No fragment                                       |
| `http://localhost:4318`                      | Yes    | Unencrypted to a loopback host, with no headers   |
| `http://[::1]:4318`                          | Yes    | An IPv6 host in brackets                          |
| ` https://collector.example.test`            | Yes    | A URL parser drops surrounding spaces             |
| `not a url`                                  | No     | Not a URL                                         |

<!-- cspell:ignore dXNlcjpwdw -->

SPEC-TELEMETRY-015 and SPEC-TELEMETRY-016, and SPEC-TELEMETRY-006 for what each valid example gives: each example takes
a configuration that is otherwise valid, with telemetry on and a valid collector endpoint.

| Collector endpoint | Collector headers                       | Valid? | Gives                                         | Why                                                                                  |
| ------------------ | --------------------------------------- | ------ | --------------------------------------------- | ------------------------------------------------------------------------------------ |
| valid              | none                                    | Yes    | No headers                                    | Headers are optional                                                                 |
| valid              | One pair, named `x-api-key`             | Yes    | That pair                                     | A list of one pair                                                                   |
| valid              | Two pairs with different names          | Yes    | Both pairs                                    | A list of pairs                                                                      |
| valid              | empty                                   | Yes    | No headers                                    | Empty is unset, and headers are optional                                             |
| valid              | One pair with an empty name             | No     |                                               | Each pair has a name                                                                 |
| `http://not a url` | `x-api-key=k`                           | No     |                                               | The endpoint is invalid, and the headers wait for it                                 |
| valid              | Text that is not name and value pairs   | No     |                                               | Headers are a list of pairs                                                          |
| valid              | `x-api-key=a%20b,x-team=7`              | Yes    | `x-api-key` with `a b`, and `x-team` with `7` | Percent-encoded values                                                               |
| valid              | `Authorization=Bearer test-token`       | Yes    | `Authorization` with `Bearer test-token`      | A plain space is part of the value                                                   |
| valid              | `Authorization=Basic dXNlcjpwdw==`      | Yes    | `Authorization` with `Basic dXNlcjpwdw==`     | The first `=` ends the name                                                          |
| valid              | `x-api-key=a%2`                         | No     |                                               | Malformed percent-encoding                                                           |
| valid              | `x-api-key=k `                          | No     |                                               | Trailing whitespace makes the setting invalid                                        |
| valid              | `x-api-key=k, x-team=7`                 | No     |                                               | The space after the comma is part of the next name, and a header name holds no space |
| valid              | `x%20team=7`                            | No     |                                               | A header name holds no space, even percent-encoded                                   |
| valid              | `café=1`                                | No     |                                               | A header name holds only ASCII letters, digits and the listed symbols                |
| valid              | `x-api-key=a%0Ab`                       | No     |                                               | A header value holds no line break                                                   |
| valid              | `x-api-key=k ,x-team=7`                 | No     |                                               | A header value neither begins nor ends with a space                                  |
| valid              | `x-api-key=a%C2%85b`                    | No     |                                               | A header value holds only ASCII characters, and U+0085 is not one                    |
| valid              | `x-api-key=caf%C3%A9`                   | No     |                                               | A header value holds only ASCII characters, and `é` is not one                       |
| valid              | `x-api-key=k` and then a no-break space | No     |                                               | A no-break space is whitespace, and is not ASCII either                              |
| valid              | `x-team=1,x-team=2`                     | Yes    | `x-team` with `2`                             | The last pair with a name gives its value                                            |
| valid              | `x-team=1,X-Team=2`                     | Yes    | `X-Team` with `2`                             | Case does not tell two header names apart                                            |

SPEC-CONFIG-028 and SPEC-CONFIG-030: each example takes a configuration that is otherwise valid, with telemetry on and
collector headers set, and says whether the headers are valid in each environment.

| Collector endpoint               | Deployed | Local development | Why                                 |
| -------------------------------- | -------- | ----------------- | ----------------------------------- |
| `http://collector.example.test`  | No       | Yes               | Neither TLS nor a loopback host     |
| `http://localhost:4318`          | Yes      | Yes               | A loopback host                     |
| `https://collector.example.test` | Yes      | Yes               | Headers over a protected connection |

SPEC-TELEMETRY-005, SPEC-TELEMETRY-014 and SPEC-TELEMETRY-008: each example takes a configuration that is otherwise
valid.

| Telemetry switch | Collector endpoint            | Collector headers | Valid? | Telemetry | Why                                              |
| ---------------- | ----------------------------- | ----------------- | ------ | --------- | ------------------------------------------------ |
| none             | valid                         | none              | Yes    | On        | On unless it is turned off                       |
| `false`          | valid                         | none              | Yes    | On        | The default, set                                 |
| none             | none                          | none              | No     |           | Telemetry is on, so it needs its collector       |
| `false`          | empty                         | none              | No     |           | Empty is unset, and the endpoint is required     |
| `true`           | none                          | none              | Yes    | Off       | No collector is needed                           |
| `true`           | `collector.example.test:4318` | empty             | Yes    | Off       | The collector's settings are ignored             |
| `TRUE`           | valid                         | none              | No     |           | Only lower case `true` and `false`               |
| `maybe`          | none                          | none              | No     |           | Names the telemetry switch, and not the endpoint |
| empty            | valid                         | none              | Yes    | On        | An empty switch is unset, so telemetry is on     |

SPEC-TELEMETRY-011: each example has otherwise valid system configuration.

| Telemetry switch | How the start ends | Process output                                             |
| ---------------- | ------------------ | ---------------------------------------------------------- |
| `true`           | Completes          | Says that telemetry is off                                 |
| `true`           | Fails on a service | Says that telemetry is off, and tells the failed check too |
| none             | Completes          | Does not say telemetry is off                              |

## What valid system configuration gives

SPEC-TELEMETRY-006 follows from these properties, checked [above](#the-settings-in-the-model):

- What Start telemetry is given for each of telemetry's settings is what the producer gives every used setting: the
  value that is set, or the default when it is unset. An unset telemetry switch is given as on. The collector's settings
  have no default, so an unset endpoint is never given, and unset headers are given as absent.
- With telemetry off, neither of the collector's settings is given, whatever was set (SPEC-CONFIG-020).
- Telemetry never makes up headers, so a collector that asks for none is never sent any.
- Operators would notice if telemetry went to another address or without its headers, since they set both. It is kept free
  to change, not promised, because PREETS-OPS-010 already promises what operators rely on, being told when telemetry fails
  to start or cannot be delivered.

### Named examples

SPEC-TELEMETRY-006: each example has an otherwise valid system configuration.

| Telemetry switch | Collector endpoint               | Collector headers | Start telemetry is given                               |
| ---------------- | -------------------------------- | ----------------- | ------------------------------------------------------ |
| none             | `https://collector.example.test` | `x-api-key=k`     | On, that endpoint and one header, `x-api-key` with `k` |
| none             | `https://collector.example.test` | none              | On, that endpoint and no headers                       |
| `true`           | `https://collector.example.test` | `x-api-key=k`     | Off alone                                              |

## Limits

- **Rules, not models.** The value rules and named examples here, SPEC-TELEMETRY-012, SPEC-TELEMETRY-015, SPEC-TELEMETRY-016, SPEC-TELEMETRY-018,
  SPEC-TELEMETRY-010, SPEC-TELEMETRY-017, SPEC-TELEMETRY-011, SPEC-TELEMETRY-019, SPEC-START-010 and SPEC-START-017,
  and the rules for the
  collector's startup health check are reviewed and not tool-checked, for tests of the code to derive from. The model tells no two endpoints or headers
  apart, so SPEC-TELEMETRY-006 is checked for whether a value is given, not for which one. Nor does it tie the value the
  telemetry switch gives to the one that was set, so SPEC-TELEMETRY-005 and SPEC-TELEMETRY-008 are checked for a switch that
  gives off, and the named examples hold how each written value is read.
- **Alloy checks are exhaustive within scope 1,** one system configuration, as
  [Scope](#scope) says.
- **Reviewed, not checked:** that Start telemetry is the stage telemetry's settings reach (SPEC-TELEMETRY-006), which
  rests on Start telemetry's row of the [composition file](../system/start.md)'s stage table.
- **Not covered:** a part of telemetry that never finishes starting, which PREETS-OPS-010 leaves out too. The start then
  neither completes nor fails, and the process output does not say why. The container takes no traffic. Starting a part contacts nothing outside the container,
  so this is unlikely, and a time limit might not fire, because setup that is stuck can block the timer as well.
- **Not covered:** how telemetry chooses when it sends what it holds, which none of its settings governs. Start
  telemetry's row of the [composition file](../system/start.md)'s stage table names only telemetry's three settings, so
  it never reads the runtime mode.
- **Not covered:** the service name of telemetry that no container sends, which is the backend's and the browser's.
- **Not covered:** anything else telemetry says of its sender, such as the application's version or which container sent
  it, except that neither variable above adds to it.
- **Not covered:** where the browser sends its telemetry, and which settings it uses; what an orderly stop delivers
  (PREETS-OPS-012); what a signal may carry, which SPEC-SYS-003 says for every part of the system; and how
  soon a container notices that telemetry is not delivered.
