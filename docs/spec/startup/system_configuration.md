---
title: System configuration
---

# System configuration: when it is valid, what it gives and what it names

System configuration is the settings a deployment starts with and keeps for its lifetime, as the root
[`GLOSSARY.md`](../../../GLOSSARY.md) defines it. This shared model is the mechanism every setting follows: when system
configuration is valid, what valid system configuration gives the stages that use settings, and what invalid system
configuration names. It names no setting and no setting owner. Each setting owner brings its settings in
its own **contribution**, which opens this model and declares each setting, its values, when it is required and used,
its default and its value rules.

The startup pipeline's two validation stages apply these rules to every contribution's settings, one of them
to the settings that are judged first and the other to the rest. When a setting judged first is invalid, that stage
applies them to every other setting too, so either stage that stops a start names the same settings. The
[composition file](../system/start.md#settings-each-stage-requires-and-uses) opens every contribution, so it is where
the hand-over is checked: each stage's settings against each contribution's rules. This file checks SPEC-CONFIG-015 for
every setting a contribution may declare. Each claim's sentence is in the
[claim map](README.md#claim-map).

## What the model holds

A system configuration has a state for each setting: unset, invalid or valid. A setting whose value is empty is
unset, as the [properties below](#every-setting-a-stage-uses) say, so the model needs no state for it. Whether a
value is valid is the value rule its contribution states; the model takes that state as given.

Each setting has one **setting owner**, as the glossary defines it. It also lists the settings it **depends on**: the other settings
whose values decide whether it is required or used, such as a switch setting for a setting that only one of its positions needs. A setting may
have a **default**, the value given when it is unset. A setting's values are atoms of any signature its contribution
names, rather than of one signature this model declares. This departs from the `formal-specs` mechanism rule, an
`abstract sig Value` that consumers extend, for a reason: the [request environment](../request/environment.md) declares
the value types a request reads, and they could extend a signature this model declares only if a request-phase file
opened this startup-phase file, which the dependency rule in the
[planning file](../../../.agents/planning.md#specs) forbids. The values are therefore `univ`: a setting whose value a
request reads takes a value type the request environment declares, and each contribution declares its own value
signatures for its other settings.

A system configuration holds which settings are **required** and **used**, which each contribution decides for its own
settings, and what it **gives** each setting: the value a stage that uses it takes.

```alloy
module startup/system_configuration

abstract sig Owner {}

abstract sig SettingState {}
one sig SettingUnset, SettingInvalid, SettingValid extends SettingState {}

abstract sig Setting {
  owner: one Owner,
  dependsOn: set Setting,
  default: lone univ
}

sig SystemConfiguration {
  state: Setting -> one SettingState,
  required: set Setting,
  used: set Setting,
  given: Setting -> lone univ
}
```

A startup-phase consumer model never holds a field of its own for a configuration value. It reads the value only
through a function over `given`, as `fun x[c] { c.given[XSetting] }` does, so removing or renaming a setting breaks the
consumer's typecheck. The request-phase models read these values from the request environment, which the
[phase boundary](../system/start.md)'s `builds` ties to `given`, so a copy that disagrees fails a phase boundary check. Review holds
every model that opens this one to that rule.

## Every setting a stage uses

### Properties

SPEC-CONFIG-004 uses these definitions and follows from these properties:

- A stage **requires** a setting when it cannot apply its rule unless the setting is set, and **uses** a setting when
  its rule reads the setting's value in this system configuration. A required setting is used. A setting that no stage
  uses in this system configuration is unused; SPEC-CONFIG-003 keeps such a setting from making system configuration
  invalid. A variable no contribution declares is not a setting and is ignored (see [how settings are written](#how-settings-are-written)).
- Each setting owner lists the stages that use its settings, and the settings' rules, in its own contribution.
- Whether a setting is required or used depends only on the values given for the settings it depends on, and a setting
  depends only on settings with the same setting owner (SPEC-CONFIG-013), for the reason the
  [composition file](../system/start.md#settings-each-stage-requires-and-uses) gives beside its check.
- A setting that depends on another is neither required nor used while that setting gives no value, because it is
  unset with no default or invalid. So it is never named then: the operator fixes the setting that is named, and the
  setting that depends on it is judged once that one gives a value. A stage that cannot tell which rule applies cannot
  tell whether the setting is needed, and naming it would send the operator to a setting that may need no change.
- No setting owner is exempt: a setting that only one stage uses is never left for that stage to refuse on its first request,
  so invalid system configuration always stops the deployment before it takes traffic. An operator would notice this
  choice: a bad setting stops a deployment instead of failing requests later. It is kept free to change, not promised,
  because a later setting whose value parses may be safe to refuse on first use instead.
- A setting whose value is empty is unset, exactly as if it had not been provided (SPEC-CONFIG-023). So an empty setting
  that is required stops the start and is named, and an empty one that is optional takes its default, or is not given when
  it has none. Deployment tools often write an empty value for a setting left blank, and an operator who leaves one blank
  means to set nothing. A value of whitespace alone is not empty. An operator would notice this choice. It is not promised,
  because no contract needs it.
- Whether a setting is valid depends only on its own value and the values of the settings it depends on, so a value rule
  never reads a setting no stage uses (SPEC-CONFIG-003). Those settings have the same setting owner. No
  setting's validity depends on a setting with another setting owner, so each setting owner's settings can be read, and
  changed, on their own. An operator would notice this choice. It is kept free to change, so that a later rule may tie
  two setting owners' settings together, such as one lifetime that must outlast another.
- Because no setting's validity depends on another setting owner's, one setting owner's settings can be judged before
  every other's without changing whether any setting is valid, and what is named does not depend on that order. The
  [startup pipeline](pipeline.md) says whose are judged first, and why.
- A stage that runs before any setting is judged reads its settings as they are written, and has a fallback for one that
  is unset or invalid. The fallback never stands for a valid value: an invalid setting is still named. The contribution
  says when one of its settings is read this way.
- What happens to invalid system configuration is SPEC-PIPE-001, in the [startup pipeline](pipeline.md).

### Every setting a stage uses, in the model

A required setting is used, by the definitions above.

```alloy
-- SPEC-CONFIG-004: kept by the definitions of required and used
fact requiredIsUsed { all c: SystemConfiguration | c.required in c.used }
```

Each contribution's facts decide which of its settings are required and used. The two properties above about the
settings a setting depends on are what every contribution keeps to. They are predicates, not facts, so that a
contribution that breaks them fails a check rather than leaving the model with fewer instances: the checks here assume
them, and the [composition file](../system/start.md#settings-each-stage-requires-and-uses) checks that the contributions keep to them.

```alloy
pred followsWhatItDependsOn {
  no s: Setting | s in s.^dependsOn
  all c, d: SystemConfiguration, s: Setting | (all t: s.dependsOn | c.given[t] = d.given[t]) implies
    ((s in c.required iff s in d.required) and (s in c.used iff s in d.used))
}

pred waitsForWhatItDependsOn {
  all c: SystemConfiguration, s: Setting | (some t: s.dependsOn | no c.given[t]) implies s not in c.used
}

pred keepsToTheProducer { followsWhatItDependsOn and waitsForWhatItDependsOn }
```

The [composition file](../system/start.md) holds the stage table on the pipelines' stages, and checks it against each contribution's rules:
SPEC-CONFIG-004, and the parts of SPEC-CONFIG-003, 015 and 020 that read which stage uses which setting.

## How settings are written

### Properties

- A setting is written as an environment variable. Its name is the variable the
  [environment variable table](../system/start.md#the-environment-variables) gives, and each contribution states the
  written form of its values.
- An environment always holds variables that are not settings, so a variable that is not in that table is ignored, never
  refused, and never changes what a start does.
- Leading or trailing whitespace makes a value invalid in every setting, with two exceptions. A setting **used exactly as
  given** keeps it as part of the value. A setting **read as a URL** follows the rule for those below. Each contribution
  says when one of its settings is either. No value but a URL is trimmed, so what an operator reads in a deployment's configuration is
  what the start judges.
- A duration is a positive whole number, one space, then `second`, `seconds`, `minute` or `minutes`, such as
  `30 minutes`. Any of the four units goes with any number, so `1 minutes` and `2 minute` are valid. A unit is read in
  lower case only.
- A setting read as a URL is judged by the URL it parses to, as the WHATWG URL Standard parses it, so what the parser
  drops or normalizes (spaces and control characters around the value, tabs and newlines in it, a port's leading zeros,
  an empty port, user name, password, query or fragment) never makes it invalid. The connection is made with the URL a value parses
  to, so a rule beyond the parser would only refuse an address that reaches the intended service.
- A host is a loopback host, as the [glossary](../../../GLOSSARY.md) defines it. An IPv6 host is in brackets, however its
  address is written, such as `[::1]` or `[0:0:0:0:0:0:0:1]`. The application cannot tell where any other host runs.
- A setting that gives an external service's address is invalid when the address carries a user name or password
  (SPEC-CONFIG-024). A credential sits only in a credential setting, where the application knows to keep it out of what it
  shows. Operators would notice this choice, since they write the address. It is not promised, because PREETS-OPS-010 AC4
  already promises what operators rely on, no credential in what a failed start reports. Keeping credentials out of an
  address does not make it fit to show: it may hold an IP address or a port, which PREETS-SECURITY-003 AC2 keeps out of
  application log output.
- A **credential setting sent to a service**, such as a password, is only sent over a connection that is protected in
  transit or a same-machine connection (SPEC-SYS-004). It is never sent over another when that one fails, nor to an
  address the service names in its reply. Protection in transit needs the service verified as the one its address
  names before the credential is sent. A connection that uses TLS is verified as the host its address names, and no
  setting turns that verification off. So set collector headers with an address that does not use TLS are invalid,
  unless the address's host is a loopback host. The headers are the invalid setting, and they depend on the address,
  so they are judged once the address gives a value, and the address never becomes invalid because of them
  (SPEC-CONFIG-022). The session store address itself has to use TLS or name a loopback host, with a password or
  without one, because what the store holds needs the same protection (SPEC-CONFIG-021, SPEC-SYS-006).
- These rules are stricter than PREETS-SECURITY-004 and PREETS-SECURITY-005 in four ways. Each requirement accepts
  refusing the connection instead of the start; system configuration is fixed for the deployment's lifetime, so a
  credential the address cannot carry could never be sent, and refusing the start names it in the process output. Each
  also allows protection by the hosting platform, and a same-machine connection to a host that is not loopback, such
  as another container on the same host; the application cannot detect either, so such a deployment uses an address
  with TLS. And PREETS-SECURITY-004 allows sending the credential to a learned address that came safely
  (SPEC-SYS-005); never sending it to an address the service names in its reply keeps it at the address the operator
  set, with no reply to judge. Operators would notice the stricter rule when a start fails, or when a session store
  that sends its clients to other addresses cannot be used. It is kept free to change, not promised, because a later
  version may give them a way to say that the platform protects the connection, or may need such a session store.

### Named examples

| Setting written                 | Valid? | Why                                       |
| ------------------------------- | ------ | ----------------------------------------- |
| A variable not in the table     | n/a    | Not a setting, so ignored                 |
| A duration ` 30 minutes`        | No     | Leading whitespace makes a value invalid  |
| A duration `30 minutes `        | No     | Trailing whitespace makes a value invalid |
| A duration `30 minutes`         | Yes    | A number, one space, a unit               |
| A duration `1 minute`           | Yes    | The singular unit                         |
| A duration `1 minutes`          | Yes    | Any unit goes with any number             |
| A duration `2 minute`           | Yes    | Any unit goes with any number             |
| A duration `30  minutes`        | No     | Exactly one space                         |
| A duration `30 hours`           | No     | Not a unit                                |
| A duration `0 minutes`          | No     | A duration is positive                    |
| A duration `1.5 minutes`        | No     | A whole number                            |
| Used exactly as given ` secret` | Yes    | Whitespace is part of the value           |

## Values, not what they name

### Properties

SPEC-CONFIG-008 follows from these properties:

- Validate system configuration judges each setting by its own value and the values of the settings it depends on. It
  never asks anything a setting names, such as a service or a directory, whether it answers, accepts the setting or
  exists.
- So a bad setting and a service that cannot answer are always told apart: a container that does not start because a
  service a setting names cannot answer started with valid system configuration, and the
  [startup health checks](health_checks.md) own that failed start,
  while invalid system configuration is SPEC-PIPE-001. Operators would notice this choice. It is kept free to change,
  not promised, because PREETS-OPS-010 AC3 already promises what operators rely on, naming which setting or which
  service failed, and keeping the two apart is one way the system keeps that promise.
- A directory that a setting names and that is missing at startup is the same case: the setting is given by its name only.

The [composition file](../system/start.md#named-examples) holds this rule's named examples, which combine more than one
setting owner's settings.

## What valid system configuration gives

### Properties

- Valid system configuration gives each setting some stage uses: its value when it is set, or its default when it is
  unset. An optional setting that is unset and has no default is given as absent.
- It gives no setting that no stage uses, whatever was set. A stage acts only on what it is given, so an unused setting
  never changes what a stage does.
- Each contribution says what its settings give and what they default to, SPEC-CONFIG-002, 005 and 020 among them, in
  its own file.

### What valid system configuration gives, in the model

What a configuration gives is defined for every configuration, valid or not, so that a contribution can decide from it
whether a setting that depends on another is required. A stage takes what a validation stage hands on: one that runs between the two
validation stages takes what the settings judged first give, whatever any other setting holds, and every stage after both
what valid system configuration gives. Only a stage that runs before any setting is judged takes its settings as written.

```alloy
-- SPEC-CONFIG-020, SPEC-CONFIG-004: kept by the validation stages' hand-over of what each setting gives
fact givenIsWhatUsedSettingsHold {
  all c: SystemConfiguration, s: Setting {
    some c.given[s] implies s in c.used
    (s in c.used and c.state[s] = SettingValid) implies some c.given[s]
    (s in c.used and c.state[s] = SettingUnset) implies c.given[s] = s.default
    c.state[s] = SettingInvalid implies no c.given[s]
  }
}
```

The [composition file](../system/start.md) checks against its stage table that system configuration gives only
settings some stage uses, and
every setting a stage uses (SPEC-CONFIG-004, 020).

## What invalid system configuration names

### Properties

SPEC-CONFIG-015 and SPEC-CONFIG-016 follow from these properties:

- The settings that make system configuration invalid are each required setting that is not set and each used setting
  that is invalid, optional ones included. A valid or unused setting is never named, whatever its value, so an operator
  is never sent to change a setting that needs no change.
- It names them all at once, not the first one found, so once every setting another depends on gives a value an
  operator fixes every setting in one change rather than one setting for each failed start, and the names never depend
  on the order the settings are checked in. Whichever validation stage stops the start names them all: the
  first judges every other setting too before it stops. An operator would notice this choice. It is kept free to change, not
  promised beyond what PREETS-OPS-010 asks, because a later setting may only be checked once another is valid.
- The process output, and telemetry when it has started, has one line for each setting named, saying whether it is missing or invalid, in the order of the
  [environment variable table](../system/start.md#the-environment-variables), and with no value. A setting is missing
  when it is required and unset, and invalid when it is set and fails its value rule. The line names the setting by its
  variable. An operator would notice this choice. It is kept free to change, not promised beyond what PREETS-OPS-010
  asks, because a later version may add detail that holds no value.
- It names settings, as PREETS-OPS-010 asks of a failed start, and never gives any setting's value, or any part of one, valid or invalid,
  credential setting or not, in the process output or through telemetry. An invalid value can hold a credential where no credential setting is, such as a session
  store address with a password in it, so leaving every value out is what keeps a credential out of that output, as
  PREETS-OPS-010 AC4 asks, without recognizing one inside a malformed value. It also keeps out a network address, which
  a value such as a session store address may hold and PREETS-SECURITY-003 AC2 keeps out of application log output,
  whatever reports the failed start (SPEC-SYS-003). An operator would notice this choice: the
  output says which settings to fix, not what they hold, and the operator reads the values in the deployment's own
  configuration. It is kept free to change, not promised beyond what PREETS-OPS-010 and PREETS-SECURITY-003 ask,
  because a later version may show a value that can hold neither a credential nor a network address.

### What invalid system configuration names, in the model

What makes system configuration invalid is what a validation stage names (SPEC-CONFIG-015), so it is defined once.

```alloy
fun named[c: SystemConfiguration]: set Setting {
  { s: c.required | c.state[s] = SettingUnset } + { s: c.used | c.state[s] = SettingInvalid }
}

pred valid[c: SystemConfiguration] { no named[c] }

pred sameDependedOn[c, d: SystemConfiguration] { all t: Setting.dependsOn | c.given[t] = d.given[t] }
```

Naming exactly the settings that make system configuration invalid means two things an operator relies on, once every
setting another depends on gives the same value. Fixing every named setting, and nothing else, makes it valid; and
leaving a named setting as it is keeps it invalid, whatever else changes. Both hold for any settings that keep to the
producer. The composition file also checks that what is named is read from its stage table (SPEC-CONFIG-015).

```alloy
-- SPEC-CONFIG-015
check fixingNamedSettingsIsEnough {
  keepsToTheProducer implies all c, d: SystemConfiguration |
    (sameDependedOn[c, d]
      and (all s: named[c] | d.state[s] = SettingValid)
      and (all s: Setting - named[c] | d.state[s] = c.state[s]))
    implies valid[d]
} for 3 but 2 SystemConfiguration

-- SPEC-CONFIG-015
check unnamedSettingsNeverFixIt {
  keepsToTheProducer implies all c, d: SystemConfiguration |
    (sameDependedOn[c, d] and (all s: named[c] | d.state[s] = c.state[s])) implies named[c] in named[d]
} for 3 but 2 SystemConfiguration
```

Invalid system configuration with a setting that depends on another meets both checks' assumptions, so neither passes
only because no invalid one does.

A setting that depends on one that is invalid, or unset with no default, is never named, for any contribution that
keeps to the producer (SPEC-CONFIG-015). An invalid setting that still gave a value would let the setting that depends
on it be required, and named, in its place.

```alloy
-- SPEC-CONFIG-015
check dependentOfUnusableNeverNamed {
  keepsToTheProducer implies all c: SystemConfiguration, s: Setting |
    (some t: s.dependsOn | c.state[t] = SettingInvalid or (c.state[t] = SettingUnset and no t.default))
      implies s not in named[c]
} for 3 but 2 SystemConfiguration
```

```alloy
-- SPEC-CONFIG-015
run fixingNamedSettingsFixesIt {
  keepsToTheProducer and some Setting.dependsOn
  some disj c, d: SystemConfiguration | sameDependedOn[c, d] and some named[c]
    and (all s: named[c] | d.state[s] = SettingValid) and (all s: Setting - named[c] | d.state[s] = c.state[s])
} for 3 but 2 SystemConfiguration
```

The [composition file](../system/start.md#named-examples) holds this rule's named examples, and SPEC-CONFIG-016's, which
combine more than one setting owner's settings.

## Witnesses

Valid system configuration, invalid system configuration that names several settings at once, and a setting that
depends on an invalid one and is not named show the facts are satisfiable and each outcome is reachable.

```alloy
-- SPEC-CONFIG-004
run validConfiguration { keepsToTheProducer and some c: SystemConfiguration | valid[c] and some c.used } for 3
-- SPEC-CONFIG-015
run namesSeveralSettings { keepsToTheProducer and some c: SystemConfiguration | #named[c] >= 3 } for 3
-- SPEC-CONFIG-015
run dependentWaits {
  keepsToTheProducer
  some c: SystemConfiguration, s: Setting |
    some s.dependsOn and c.state[s.dependsOn] = SettingInvalid and c.state[s] = SettingInvalid and s not in named[c]
} for 3
```

## Limits

- **Alloy checks are exhaustive within scope 3, and 2 system configurations.** SPEC-CONFIG-015 is checked here for any
  three settings that keep to the producer, one of them depending on another, and no check compares more than two
  configurations. The [composition file](../system/start.md) checks SPEC-CONFIG-003, 004, 013, 015 and 020 over every
  contribution's settings, exhaustively within scope 2: two system configurations and two atoms of each value type,
  with room for every setting and setting owner the contributions declare. A contribution's own file checks its own
  settings within its stated scope. A setting's value is an atom; its contribution's value rules decide whether it is
  valid.
- **Rules, not models.** SPEC-CONFIG-002, 005, 007, 008, 012, 016, 021, 022, 023 and 024 are about a setting's value or
  what is shown, so they are properties and named examples in each contribution and the composition file, reviewed and
  not tool-checked, for tests of the code to derive from. So are the named examples for the checked claims.
  SPEC-CONFIG-002 and 005 are also checked in [system/start.md](../system/start.md) for their given half.
- **Assumed, not modeled:** a stage acts only on what valid system configuration gives it. That is why a setting no stage
  is given (SPEC-CONFIG-020) never changes what the system does.
- **Assumed, not modeled:** a deployment keeps the system configuration it started with for its whole lifetime, so no
  two requests to one deployment see different system configuration.
- **Reviewed, not checked:** that no startup-phase consumer model holds a field of its own for a configuration value.
  Request-phase models read the request environment, whose fields the [phase boundary](../system/start.md)'s `builds` ties to
  `given`. Alloy cannot show that a stage reads only the settings its table lists, which the code must show.
- **Not here:** what a start does when a service a setting names does not answer. The [startup health
  checks](health_checks.md) ask.
- **Every contribution's settings are judged here.** A setting some stage requires that is missing, or a setting some
  stage uses that is invalid, makes system configuration invalid and is named like any other, whichever contribution
  declares it; what is named says which settings, not which setting owner they belong to. A setting no stage uses never
  makes it invalid (SPEC-CONFIG-003).
- **Process output and telemetry:** what invalid system configuration names is held to the rules for application log
  output (PREETS-SECURITY-003 AC2) in the process output, and to the same rules through telemetry. The
  [startup result](result.md) says which failed starts telemetry carries.
- **Not covered:** a credential presented to an identity provider and the addresses a provider gives
  (SPEC-SYS-004 and SPEC-SYS-005), because a tenant file names the provider and no start reaches it; secrets a setting would hold, and where a secret lives; switches for local development that no
  contribution declares; where the environment's variables come from; and, of what a deployment that fails to start
  reports (PREETS-OPS-010), anything beyond the settings invalid system configuration names and that it gives no value:
  the [startup result](result.md) says what a start that fails later names.
