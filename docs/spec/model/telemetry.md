---
title: Telemetry settings
---

# Telemetry's settings

Telemetry's contribution to the [system configuration](system_configuration.md): the collector endpoint and the
collector headers. Every feature emits telemetry, so telemetry, not any one feature, is these settings' setting owner,
and its contribution is a shared model. Valid system configuration gives them to the Start telemetry stage of the
[startup pipeline](../startup.md). When that stage runs relative to the other stages of a start is not decided here. Each
claim's sentence is in the [claim map](../README.md#telemetry-claims).

## The stage that uses them

The checked encoding of this table is `stageRequires` and `stageUses` in
[system/start.md](../system/start.md#settings-each-stage-requires-and-uses).

| Stage           | Settings                                       |
| --------------- | ---------------------------------------------- |
| Start telemetry | Collector endpoint, collector headers when set |

- Start telemetry requires the collector endpoint in every system configuration, because there is nowhere to send
  telemetry without one. It uses the collector headers when they are set.

## The settings in the model

Telemetry owns two settings, neither depending on another and neither with a default. The collector endpoint is
required in every system configuration. The collector headers are optional, and used in every system configuration.
The model does not tell their values apart. This contribution constrains `required`, `used` and `given` of the system
configuration for its own settings only.

```alloy
module model/telemetry
open model/system_configuration

one sig TelemetryOwner extends Owner {}

sig CollectorEndpointValue {}
sig CollectorHeadersValue {}

one sig CollectorEndpoint, CollectorHeaders extends Setting {} {
  owner = TelemetryOwner and no dependsOn and no default
}

-- kept by each setting's value rule: a valid setting holds a value of its type
fact telemetryValues {
  all c: SystemConfiguration {
    c.given[CollectorEndpoint] in CollectorEndpointValue
    c.given[CollectorHeaders] in CollectorHeadersValue
  }
}

-- kept by Start telemetry needing where to send telemetry, and the headers when they are set
fact telemetryRequiresAndUses {
  all c: SystemConfiguration {
    CollectorEndpoint in c.required
    CollectorHeaders in c.used - c.required
  }
}
```

SPEC-TELEMETRY-001: no deployment starts with nowhere to send its telemetry. The check holds that an unset endpoint
makes the configuration invalid, and that valid configuration always gives one. A contribution that made the endpoint
optional, with or without a default, fails this check. A default on the endpoint while it stays required changes nothing
here, because the producer names every required setting that is unset whatever its default.

```alloy
-- SPEC-TELEMETRY-001
check unsetEndpointNeverValid {
  all c: SystemConfiguration | c.state[CollectorEndpoint] = SettingUnset implies not valid[c]
  all c: SystemConfiguration | valid[c] implies some c.given[CollectorEndpoint]
} for 1
```

SPEC-TELEMETRY-004: telemetry sends a collector only what an operator set, so a collector that asks for no headers is
never sent any, and headers an operator set always reach it. The check holds that valid system configuration gives
collector headers exactly when they are set; that it always gives the endpoint is held by SPEC-TELEMETRY-001's check
above. A contribution that gave the headers a default, or dropped headers that are set, fails this check. That Start
telemetry is the stage these settings reach is its row of the [composition file](../system/start.md)'s stage table, reviewed against this file's
[table](#the-stage-that-uses-them): no check looks at which stage uses a setting.

```alloy
-- SPEC-TELEMETRY-004
check givenOnlyWhatIsSet {
  all c: SystemConfiguration | valid[c] implies {
    some c.given[CollectorHeaders] implies c.state[CollectorHeaders] = SettingValid
    c.state[CollectorHeaders] = SettingValid implies some c.given[CollectorHeaders]
  }
} for 1
```

The model states what Start telemetry takes as given as a predicate over its own names, which the
[composition file](../system/start.md) proves valid system configuration meets.

```alloy
pred hasCollectorEndpoint[c: SystemConfiguration] { one c.given[CollectorEndpoint] }
```

Valid system configuration with no headers, which gives the headers as absent, and with headers, show the facts are
satisfiable and each outcome is reachable, so neither check passes only because no system configuration is valid. Unset
collector endpoint meets SPEC-TELEMETRY-001's assumption, so that check does not pass only because no system
configuration leaves it unset.

```alloy
-- SPEC-TELEMETRY-001
run unsetEndpointReachable {
  some c: SystemConfiguration | c.state[CollectorEndpoint] = SettingUnset
} for 1
-- SPEC-TELEMETRY-001, SPEC-TELEMETRY-004
run validWithoutHeaders {
  some c: SystemConfiguration | valid[c] and c.state[CollectorHeaders] = SettingUnset and no c.given[CollectorHeaders]
} for 1
-- SPEC-TELEMETRY-004
run validWithHeaders {
  some c: SystemConfiguration | valid[c] and some c.given[CollectorHeaders]
} for 1
```

## Scope

Every check and witness here runs for 1: one system configuration, and one value of each value type. Each check reads
one system configuration at a time and compares it with no other, so a second one adds no case. The model tells no two
values of a setting apart, and every check asks only whether a value is given, so a second value adds no case either.
Every check is exhaustive within this scope.

## Value rules

### Properties

SPEC-TELEMETRY-001 follows from the first property, SPEC-TELEMETRY-002 from the second and third, and SPEC-TELEMETRY-003
from the fourth. SPEC-CONFIG-004 applies them:

- The collector endpoint is required in every system configuration and has no default. Telemetry is how an operator
  usually sees a running deployment, so a deployment never starts with nowhere to send it, and a default endpoint would
  only hide a missing setting. Operators would notice this choice: no deployment can run with telemetry off. It is kept
  free to change, not promised, because whether a deployment may run unobserved is a decision for an operations
  expectation, and no operations expectation makes it.
- A collector endpoint is an absolute URL that names a host. A value with no host, such as a path alone, or with no
  scheme in front of its host, is invalid. Which schemes are valid is not decided here.
- A collector endpoint never carries a user name or password: one that does is invalid, as a session store address that
  does is (SPEC-CONFIG-009). The collector headers are telemetry's credential setting, so a credential sits only there
  and the endpoint is never one. Operators would notice this choice, since they write the endpoint. It is kept free to
  change, not promised, because PREETS-OPS-010 AC4 already promises what operators rely on, no credential in what a
  failed start reports. Keeping credentials out of the endpoint does not make it fit to show: an endpoint may hold an IP
  address or a port, which PREETS-SECURITY-003 AC2 keeps out of application log output.
- The collector headers are optional, so a collector that asks for no headers needs none. Set collector headers are a
  list of one or more pairs, each a name and a value, and each pair's name is not empty. Any other set value is
  invalid, an empty one included, as every set setting that is empty is. Operators would notice which values are
  refused, since they write the headers. It is kept free to change, not promised, because the literal form of the
  headers is not decided here.
- The collector headers are a credential setting, so what Validate system configuration names never carries their
  value (SPEC-CONFIG-010). Neither setting is judged by whether the collector answers or accepts it (SPEC-CONFIG-008).

### Named examples

SPEC-TELEMETRY-002: telemetry's settings are independent of every other setting owner's, so these examples take a
configuration that is otherwise valid, with collector headers unset.

| Collector endpoint                           | Valid? | Why                                               |
| -------------------------------------------- | ------ | ------------------------------------------------- |
| `https://collector.example.test`             | Yes    | An absolute URL with a host                       |
| `https://collector.example.test:4318`        | Yes    | A host and a port                                 |
| `https://collector.example.test/otlp`        | Yes    | A path after the host                             |
| `collector.example.test:4318`                | No     | No scheme, so not an absolute URL                 |
| `/v1/traces`                                 | No     | A path alone names no host                        |
| `https://`                                   | No     | A scheme alone names no host                      |
| `https://user:secret@collector.example.test` | No     | An endpoint never carries a user name or password |
| `https://user@collector.example.test`        | No     | Not even a user name alone                        |
| `not a url`                                  | No     | Not a URL                                         |

SPEC-TELEMETRY-001 and SPEC-TELEMETRY-003: each example takes a configuration that is otherwise valid, with a valid
collector endpoint unless its row says otherwise.

| Collector endpoint | Collector headers                     | Valid? | Why                                  |
| ------------------ | ------------------------------------- | ------ | ------------------------------------ |
| none               | none                                  | No     | Every deployment needs its collector |
| empty              | none                                  | No     | Present but empty is invalid         |
| valid              | none                                  | Yes    | Headers are optional                 |
| valid              | One pair, named `x-api-key`           | Yes    | A list of one pair                   |
| valid              | Two pairs, each with a name           | Yes    | A list of pairs                      |
| valid              | empty                                 | No     | Set headers must not be empty        |
| valid              | One pair with an empty name           | No     | Each pair has a name                 |
| valid              | Text that is not name and value pairs | No     | Headers are a list of pairs          |

## What valid system configuration gives

SPEC-TELEMETRY-004 follows from these properties, checked [above](#the-settings-in-the-model):

- What Start telemetry is given for each of telemetry's settings is what the producer gives every used setting: the
  value that is set, or the default when it is unset. Neither setting has a default, so an unset endpoint is never
  given, and unset headers are given as absent.
- Telemetry never makes up headers, so a collector that asks for none is never sent any.

## Limits

- **Rules, not models.** The value rules and named examples here, SPEC-TELEMETRY-002 and SPEC-TELEMETRY-003, are
  reviewed and not tool-checked, for tests of the code to derive from. The model tells no two endpoints or headers
  apart, so SPEC-TELEMETRY-004 is checked for whether a value is given, not for which one.
- **Alloy checks are exhaustive within scope 1,** one system configuration and one value of each value type, as
  [Scope](#scope) says.
- **Reviewed, not checked:** that Start telemetry is the stage telemetry's settings reach (SPEC-TELEMETRY-004), which
  rests on Start telemetry's row of the [composition file](../system/start.md)'s stage table.
- **Not decided here:** which schemes a collector endpoint may use, and so whether telemetry reaches its collector
  encrypted; whether an endpoint may carry a query string or fragment; the literal form of the collector headers, such
  as how pairs and a name from its value are separated, and how a value is encoded; whether an endpoint's host may be an
  IP address as well as a name; and each setting's external name.
- **Not covered:** when Start telemetry runs relative to Start deployment and Receive request, and what needs the
  started telemetry it gives; where the browser sends its telemetry, and which settings it uses; what a deployment
  reports when telemetry started but cannot deliver to its collector (PREETS-OPS-010), and what an orderly stop delivers
  (PREETS-OPS-012); and what a signal may carry (PREETS-SECURITY-003).
