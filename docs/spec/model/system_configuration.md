---
title: System configuration
---

# System configuration: when it is valid, what it gives and what it names

System configuration is the settings a deployment starts with and keeps for its lifetime, as the root
[`GLOSSARY.md`](../../../GLOSSARY.md) defines it. These rules say when it is valid, for each setting they list,
what valid system configuration gives the stages after it, and what invalid system configuration names. The pipeline's
Validate system configuration stage applies them. Each setting in the table under
[every setting a stage uses](#every-setting-a-stage-uses) has its rules here; Limits names the settings these rules do
not list.

Which settings each resolution mode requires and uses, what valid system configuration gives and what invalid system
configuration names are also an Alloy model. This file checks SPEC-CONFIG-006 and 011; the
[pipeline](../pipeline.md#settings-each-stage-requires-and-uses) checks SPEC-CONFIG-001, 003, 004 and 006 against its
stage table. The
rules about a setting's value, such as a lifetime's bound or the session store address's form, are properties in plain
words and tables of named examples, reviewed and not tool-checked, for tests of the code to derive from. Each claim's
sentence is in the [claim map](../README.md#system-configuration-claims).

## What the model holds

A system configuration has a state for each setting: unset, invalid or valid. A value that is present but empty is
invalid, as the [properties below](#every-setting-a-stage-uses) say, so the model needs no state for it, and the named
examples show it. A setting's value is not modeled: the value rules decide whether it is valid, and the model takes
that state as given. The resolution mode is a setting too; when it is valid, the configuration has a known resolution
mode, and when it is invalid, the mode is unknown.

Shared models that need the resolution mode open this one, as the [tenancy model](tenancy.md) does.

```alloy
module model/system_configuration

abstract sig ResolutionMode {}
one sig HostMode, StaticMode extends ResolutionMode {}

abstract sig SettingState {}
one sig SettingUnset, SettingInvalid, SettingValid extends SettingState {}

abstract sig Setting {}
one sig Mode, BaseHostname, StaticAlias, ConfigurationDirectory, CacheLifetime, SignInTransactionLifetime,
  SessionStoreAddress, SessionStorePassword extends Setting {}

sig SystemConfiguration {
  state: Setting -> one SettingState,
  mode: lone ResolutionMode
}

-- kept by the resolution mode's value rule: only a known mode is a valid mode
fact knownModeIsValidMode {
  all c: SystemConfiguration | some c.mode iff c.state[Mode] = SettingValid
}
```

## Every setting a stage uses

### Properties

SPEC-CONFIG-004 uses these definitions and follows from these properties:

- A stage **requires** a setting when it cannot apply its rule unless the setting is set, and **uses** a setting when
  its rule reads the setting's value in this system configuration. A required setting is used. A setting in the table
  below that no stage uses in this system configuration is unused; SPEC-CONFIG-003 keeps such a setting of tenant
  resolution from making system configuration invalid. Whether a setting the table does not list is refused is not
  decided here.
- Each feature lists the stages that use its settings, and the settings' rules, in its own contribution:
  [tenant resolution's](../tenant_resolution/settings.md), [sign-in's](../sign_in/settings.md) and
  [the session store's](session_store.md).
- No feature is exempt: a setting that only one stage uses is never left for that stage to refuse on its first request,
  so invalid system configuration always stops the deployment before it takes traffic. An operator would notice this
  choice: a bad setting stops a deployment instead of failing requests later. It is kept free to change, not promised,
  because a later setting whose value parses may be safe to refuse on first use instead.
- A setting that is present but empty is set, and invalid: no empty value is a valid value for any setting here. An
  empty value never stands for an unset one, so a half-edited setting is never replaced by its default without the
  operator knowing. An operator would notice this choice. It is kept free to change, so that a later version may read an
  empty value as unset where a deployment tool can only write empty values.
- Whether a setting is valid depends only on its own value and on the settings of its own feature. No setting's validity
  depends on another feature's setting, so each feature's settings here can be read, and changed, on their own. An
  operator would notice this choice. It is kept free to change, so that a later rule may tie two features' settings
  together, such as one lifetime that must outlast another.

### The stage table in the model

The [pipeline](../pipeline.md#settings-each-stage-requires-and-uses) holds this table on its own stages, and checks it
against the rules per setting under [valid system configuration](#valid-system-configuration): SPEC-CONFIG-004, and the
parts of SPEC-CONFIG-001, 003 and 006 that read which stage uses which setting.

### Named examples

The [pipeline](../pipeline.md#named-examples) holds the named examples that combine more than one feature's settings.

## Valid system configuration

### Properties

SPEC-CONFIG-011 and SPEC-CONFIG-003 use the definitions and properties in
[tenant resolution's settings](../tenant_resolution/settings.md#valid-system-configuration), and:

- What happens to invalid system configuration is SPEC-PIPE-001, in the [pipeline](../pipeline.md).

### The rules in the model

Each setting's rule, as the properties above and the sections below state it. The resolution mode, the configuration
directory and the session store address are required in every system configuration; the base hostname is required and
used only in host mode, and the static alias only in static mode; the lifetimes and the session store password are
optional and used in every resolution mode. What makes system configuration invalid is what Validate system
configuration names (SPEC-CONFIG-006), so it is defined once.

```alloy
fun requiredSettings[c: SystemConfiguration]: set Setting {
  Mode + ConfigurationDirectory + SessionStoreAddress
    + (c.mode = HostMode => BaseHostname else none)
    + (c.mode = StaticMode => StaticAlias else none)
}

fun usedSettings[c: SystemConfiguration]: set Setting {
  requiredSettings[c] + CacheLifetime + SignInTransactionLifetime + SessionStorePassword
}

fun named[c: SystemConfiguration]: set Setting {
  { s: requiredSettings[c] | c.state[s] = SettingUnset } + { s: usedSettings[c] | c.state[s] = SettingInvalid }
}

pred valid[c: SystemConfiguration] { no named[c] }
```

Each mode's rule has what it needs in valid system configuration: host mode a valid base hostname, static mode a valid
static alias (SPEC-CONFIG-011).

```alloy
-- SPEC-CONFIG-011
check everyModeHasItsSettings {
  all c: SystemConfiguration | valid[c] implies {
    some c.mode
    c.mode = HostMode implies c.state[BaseHostname] = SettingValid
    c.mode = StaticMode implies c.state[StaticAlias] = SettingValid
  }
} for 2
```

A valid unused setting is harmless, and so is an invalid one: valid host mode with an invalid static alias shows the
outcome SPEC-CONFIG-003 exists for. The pipeline checks the claim itself against its stage table.

```alloy
-- SPEC-CONFIG-003
run invalidUnusedSettingIsHarmless {
  some c: SystemConfiguration | valid[c] and c.mode = HostMode and c.state[StaticAlias] = SettingInvalid
} for 2
```

Each setting's value rules and named examples are in its feature's contribution.

## Values, not what they name

### Properties

SPEC-CONFIG-008 follows from these properties:

- Validate system configuration judges each setting by its value alone. It never asks the session store, the
  configuration directory or anything else a setting names whether it answers, accepts the setting or exists.
- So a bad setting and a service that cannot answer are always told apart: a container that does not start because its
  session store cannot answer started with valid system configuration, and PREETS-OPS-011 AC1 owns that failed start,
  while invalid system configuration is SPEC-PIPE-001. Operators would notice this choice. It is kept free to change,
  not promised, because PREETS-OPS-010 AC3 already promises what operators rely on, naming which setting or which
  service failed, and keeping the two apart is one way the system keeps that promise.
- A configuration directory that is missing at startup is the same case, as
  [what valid system configuration gives](#what-valid-system-configuration-gives) says.

The [pipeline](../pipeline.md#named-examples) holds this rule's named examples, which combine more than one feature's
settings.

## What valid system configuration gives

### Properties

The properties of what valid system configuration gives each setting, SPEC-CONFIG-001, 002 and 005 among them, are in
each feature's contribution: [tenant resolution's](../tenant_resolution/settings.md#what-valid-system-configuration-gives),
[sign-in's](../sign_in/settings.md#what-valid-system-configuration-gives) and
[the session store's](session_store.md#what-valid-system-configuration-gives).

### What valid system configuration gives, in the model

The settings valid system configuration gives the stages after Validate system configuration, as the properties above
list them.

```alloy
fun given[c: SystemConfiguration]: set Setting {
  Mode + ConfigurationDirectory + CacheLifetime + SignInTransactionLifetime + SessionStoreAddress + SessionStorePassword
    + (c.mode = HostMode => BaseHostname else none)
    + (c.mode = StaticMode => StaticAlias else none)
}
```

Valid system configuration gives only settings some stage uses, which the pipeline checks against its stage table
(SPEC-CONFIG-001). That no stage then behaves differently for two configurations that differ only in an unused setting
rests on a stage acting only on what it is given, which Limits lists as assumed.

Each feature's contribution holds its named examples of what valid system configuration gives.

## What invalid system configuration names

### Properties

SPEC-CONFIG-006 and SPEC-CONFIG-010 follow from these properties:

- The settings that make system configuration invalid are each required setting that is not set and each used setting
  that is invalid. A valid or unused setting is never named, whatever its value, so an operator is never sent to change
  a setting that needs no change.
- It names them all at once, not the first one found, so once the resolution mode is known an operator fixes every
  setting in one change rather than one setting for each failed start, and the names never depend on the order the
  settings are checked in. An operator would notice this choice. It is kept free to change, not promised beyond what
  PREETS-OPS-010 asks, because a later setting may only be checked once another is valid.
- It names settings, as PREETS-OPS-010 asks of a failed start, and never gives any setting's value, valid or invalid,
  credential setting or not. An invalid value can hold a credential where no credential setting is, such as a session
  store address with a password in it, so leaving every value out is what keeps a credential out of that output, as
  PREETS-OPS-010 AC4 asks, without recognizing one inside a malformed value. An operator would notice this choice: the
  output says which settings to fix, not what they hold, and the operator reads the values in the deployment's own
  configuration. It is kept free to change, not promised beyond what PREETS-OPS-010 asks, because a later version may
  show a value that can never hold a credential.
- With no known resolution mode, the settings that depend on it are never named, as
  [tenant resolution's settings](../tenant_resolution/settings.md#valid-system-configuration) say.

### What invalid system configuration names, in the model

Naming exactly the settings that make system configuration invalid means two things an operator relies on, once the
resolution mode is known. Fixing every named setting, and nothing else, makes it valid; and leaving a named setting as
it is keeps it invalid, whatever else changes. The pipeline also checks that what is named is read from its stage
table (SPEC-CONFIG-006).

```alloy
-- SPEC-CONFIG-006
check fixingNamedSettingsIsEnough {
  all c, d: SystemConfiguration |
    (some c.mode and d.mode = c.mode
      and (all s: named[c] | d.state[s] = SettingValid)
      and (all s: Setting - named[c] | d.state[s] = c.state[s]))
    implies valid[d]
} for 2

-- SPEC-CONFIG-006
check unnamedSettingsNeverFixIt {
  all c, d: SystemConfiguration |
    (d.mode = c.mode and (all s: named[c] | d.state[s] = c.state[s])) implies named[c] in named[d]
} for 2
```

Invalid system configuration meets both checks' assumptions, so neither passes only because no invalid one does.

```alloy
-- SPEC-CONFIG-006
run fixingNamedSettingsFixesIt {
  some disj c, d: SystemConfiguration | some c.mode and some named[c] and d.mode = c.mode
    and (all s: named[c] | d.state[s] = SettingValid) and (all s: Setting - named[c] | d.state[s] = c.state[s])
} for 2
```

The [pipeline](../pipeline.md#named-examples) holds this rule's named examples, and SPEC-CONFIG-010's, which combine
more than one feature's settings.

## Witnesses

Valid system configuration in each mode, invalid system configuration that names several settings at once, and
system configuration with no known resolution mode show the facts are satisfiable and each outcome is reachable.

```alloy
run validInHostMode { some c: SystemConfiguration | valid[c] and c.mode = HostMode } for 2
run validInStaticMode { some c: SystemConfiguration | valid[c] and c.mode = StaticMode } for 2
run namesSeveralSettings { some c: SystemConfiguration | #named[c] >= 3 } for 2
run noKnownMode { some c: SystemConfiguration | c.state[Mode] = SettingInvalid and some named[c] - Mode } for 2
```

## Limits

- **Alloy checks are exhaustive within scope 2.** SPEC-CONFIG-001, 003, 004, 006 and 011 are checked here and in the
  [pipeline](../pipeline.md#settings-each-stage-requires-and-uses) over every pair of system configurations: every
  setting's state is a one-atom signature, and no check compares more than two configurations. A setting's value is not
  modeled; the model takes each setting's state as given.
- **Rules, not models.** SPEC-CONFIG-002, 005, 007, 008, 009, 010 and 012 are about a setting's value or what is shown,
  so they are properties and named examples, reviewed and not tool-checked, for tests of the code to derive from. So
  are the named examples for the checked claims.
- **Assumed, not modeled:** a stage acts only on what valid system configuration gives it, so a setting it is not given
  never changes what it does (SPEC-CONFIG-001).
- **Assumed, not modeled:** a deployment keeps the system configuration it started with for its whole lifetime, so no
  two requests to one deployment see different system configuration.
- **Not modeled:** that a container whose session store cannot answer when it starts fails that start and takes no
  traffic from it (PREETS-OPS-011 AC1).
- **Not system configuration here:** telemetry settings, its headers included. PREETS-OPS-010 counts a missing or
  malformed telemetry setting as telemetry failing to start, not as invalid system configuration, and no stage after
  Validate system configuration uses one.
- **Not covered:** identity provider client secrets, and where a tenant's secret lives; the identity provider switch
  for local development; how the session store's records are kept apart from other data in it; the session store
  address's scheme and the store's other options; sign-in's settings other than the sign-in transaction lifetime;
  where settings come from, and whether a setting these rules do not list is refused; and, of what a deployment that
  fails to start reports (PREETS-OPS-010), anything beyond the settings invalid system configuration names and that
  it gives no value.
