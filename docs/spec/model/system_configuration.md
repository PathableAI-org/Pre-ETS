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
configuration names are also an Alloy model, which checks SPEC-TENANT-020, SPEC-CONFIG-001, 003, 004 and 006. The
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
- SPEC-TENANT-020 is tenant resolution's case of SPEC-CONFIG-004.
- The Sign-in handler, not a stage, writes the transaction with its lifetime; Consume sign-in transaction uses the same
  sign-in transaction lifetime, so the setting is used whichever of them reads it first.
- Every stage that reads or writes the session store requires the session store address, in every resolution mode, so
  every system configuration requires it. Those stages also use the session store password when it is set. The Sign-in
  handler and logout reach the session store too, and use only the session store address, which every system
  configuration requires, and the session store password when it is set.
- Each setting belongs to the features whose stages use it. Its rules are in the section below that names it, or, for
  tenant resolution's other settings, under [valid system configuration](#valid-system-configuration):

  | Feature                                             | Stage                       | Settings                                                                    |
  | --------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------- |
  | [Tenant resolution](../tenant_resolution/README.md) | Select tenant               | Resolution mode, base hostname in host mode, static alias in static mode    |
  | Tenant resolution                                   | Take tenant configuration   | Configuration directory, cache lifetime                                     |
  | [Session admission](../session_admission/README.md) | Admit session               | Session store address, session store password                               |
  | [Sign-in](../sign_in/README.md)                     | Match sign-in transaction   | Session store address, session store password                               |
  | Sign-in                                             | Consume sign-in transaction | Sign-in transaction lifetime, session store address, session store password |
  | Sign-in                                             | Establish session           | Session store address, session store password                               |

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

The table above, as the model's stage table. Select tenant reads the resolution mode in every system configuration,
whether or not the mode is known, to apply its mode's rule.

```alloy
abstract sig Stage {}
one sig SelectTenant, TakeTenantConfiguration, AdmitSession, MatchSignInTransaction, ConsumeSignInTransaction,
  EstablishSession extends Stage {}

fun stageRequires[c: SystemConfiguration, st: Stage]: set Setting {
  st = SelectTenant => Mode + (c.mode = HostMode => BaseHostname else none)
                         + (c.mode = StaticMode => StaticAlias else none)
  else st = TakeTenantConfiguration => ConfigurationDirectory
  else SessionStoreAddress
}

fun stageUses[c: SystemConfiguration, st: Stage]: set Setting {
  stageRequires[c, st]
    + (st = TakeTenantConfiguration => CacheLifetime else none)
    + (st in AdmitSession + MatchSignInTransaction + ConsumeSignInTransaction + EstablishSession
         => SessionStorePassword else none)
    + (st = ConsumeSignInTransaction => SignInTransactionLifetime else none)
}

fun usedByAStage[c: SystemConfiguration]: set Setting { { s: Setting | some st: Stage | s in stageUses[c, st] } }
```

The rules under [valid system configuration](#valid-system-configuration) are written per setting, not per stage.
SPEC-CONFIG-004 checks that the two agree: valid system configuration leaves no stage without a setting it requires,
or with an invalid setting it uses.

```alloy
-- SPEC-CONFIG-004
check everyStageGetsItsSettings {
  all c: SystemConfiguration, st: Stage | valid[c] implies {
    all s: stageRequires[c, st] | c.state[s] != SettingUnset
    all s: stageUses[c, st] | c.state[s] != SettingInvalid
  }
} for 3
```

### Named examples

Each example sets a valid configuration directory and session store address, and changes only what its row names.

| Resolution mode | Tenant resolution settings                                 | Sign-in transaction lifetime | Valid? | Why                                                |
| --------------- | ---------------------------------------------------------- | ---------------------------- | ------ | -------------------------------------------------- |
| Host            | Base hostname `example.test`                               | none                         | Yes    | No stage requires the sign-in transaction lifetime |
| Host            | Base hostname `example.test`                               | `soon`                       | No     | Sign-in uses its lifetime in every resolution mode |
| Static          | Static alias `springfield`                                 | 0 seconds                    | No     | Sign-in uses its lifetime in every resolution mode |
| Host            | Base hostname `example..test`                              | 2 minutes                    | No     | A valid lifetime never makes up for an invalid one |
| Host            | Base hostname empty                                        | none                         | No     | Present but empty is invalid                       |
| Host            | Base hostname `example.test`, cache lifetime empty         | none                         | No     | An empty cache lifetime is not the default         |
| Host            | Base hostname `example.test`, static alias empty           | none                         | Yes    | An unused setting is ignored, even empty           |
| Host            | Base hostname `example.test`, session store password empty | none                         | No     | A password that is set must not be empty           |

## Valid system configuration

### Properties

SPEC-TENANT-020 and SPEC-CONFIG-003 use these definitions and properties:

- A base hostname is a hostname, as the glossary defines it. One label is enough: `localhost` is a valid base
  hostname, as local development's `springfield.localhost` needs. Letter case doesn't matter, because selecting a tenant
  alias ([tenant resolution's rules](../tenant_resolution/rules.md#selecting-a-tenant-alias)) ignores the base
  hostname's letter case.
- Every mode requires a known resolution mode and a configuration directory; host mode also requires a base hostname,
  and static mode a static alias. The cache lifetime is never required. Each required setting is one Select tenant needs
  to apply its mode's rule, and each used setting must be valid for that rule to select only hostname labels. So a
  started deployment never meets a request it has no rule to resolve, as [tenancy.md](tenancy.md)'s
  `staticDeploymentHasStaticAlias` checks. Which settings a mode requires is a choice an operator would notice; it is
  kept free to change as resolution modes change.
- Static mode never needs a base hostname, and host mode never needs a static alias. A static alias set in host mode,
  or a base hostname set in static mode, is ignored, whatever its value, so it never makes system configuration
  invalid (SPEC-CONFIG-003). A setting left over from another resolution mode stays harmless, so changing mode never
  needs a cleanup first. An operator would notice this choice. It is kept free to change, so that a later version may
  refuse a setting left over from another resolution mode, to catch a mistyped or half-finished change of mode.
- A static alias is never corrected: `Springfield` is refused, not lowercased.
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
static alias (SPEC-TENANT-020).

```alloy
-- SPEC-TENANT-020
check everyModeHasItsSettings {
  all c: SystemConfiguration | valid[c] implies {
    some c.mode
    c.mode = HostMode implies c.state[BaseHostname] = SettingValid
    c.mode = StaticMode implies c.state[StaticAlias] = SettingValid
  }
} for 3
```

Two system configurations that differ only in settings no stage uses are both valid or both invalid (SPEC-CONFIG-003).

```alloy
pred differOnlyInUnused[c, d: SystemConfiguration] {
  c.mode = d.mode
  all s: usedByAStage[c] | c.state[s] = d.state[s]
}

-- SPEC-CONFIG-003
check unusedSettingNeverMakesInvalid {
  all c, d: SystemConfiguration | differOnlyInUnused[c, d] implies (valid[c] iff valid[d])
} for 3
```

### Named examples

Each example also sets a valid session store address.

| Resolution mode | Configuration directory | Base hostname       | Static alias   | Valid? | Why                                           |
| --------------- | ----------------------- | ------------------- | -------------- | ------ | --------------------------------------------- |
| Host            | named                   | `example.test`      | none           | Yes    | Host mode with its base hostname              |
| Host            | named                   | none                | none           | No     | Host mode needs a base hostname               |
| Host            | named                   | `example.test`      | `springfield`  | Yes    | An unused static alias is harmless            |
| Host            | named                   | `example.test`      | `Spring field` | Yes    | An unused static alias is ignored             |
| Host            | named                   | `example..test`     | none           | No     | The base hostname must be valid               |
| Host            | named                   | `localhost`         | none           | Yes    | One label is a hostname                       |
| Host            | named                   | `Example.Test`      | none           | Yes    | Letter case doesn't matter                    |
| Host            | named                   | `example.test.`     | none           | No     | A base hostname has no final dot              |
| Host            | named                   | `example.test:3000` | none           | No     | A base hostname has no port                   |
| Static          | named                   | `example..test`     | `springfield`  | Yes    | An unused base hostname is ignored            |
| Static          | named                   | none                | `Springfield`  | No     | A static alias is never lowercased            |
| Static          | named                   | none                | `springfield`  | Yes    | Static mode needs no base hostname            |
| Static          | named                   | `example.test`      | none           | No     | Static mode needs a static alias              |
| Host            | none                    | `example.test`      | none           | No     | Every mode needs a directory                  |
| none            | named                   | `example.test`      | `springfield`  | No     | A resolution mode must be named               |
| `subdomain`     | named                   | `example.test`      | none           | No     | Not a known resolution mode                   |
| Static          | named                   | none                | `north shore`  | No     | The static alias must be a valid tenant alias |
| Host            | empty                   | `example.test`      | none           | No     | An empty directory is set but invalid         |

## Cache lifetime

### Properties

SPEC-TENANT-027 follows from these properties:

- The cache lifetime is optional in every resolution mode.
- A cache lifetime that is set must be a positive duration: zero would cache nothing, and a negative or unreadable one
  has no meaning. System configuration with any other value is not valid. An operator would notice which values are
  refused; this is kept free to change because the accepted range may widen, for example to let 0 turn caching off.

### Named examples

The cache lifetime is independent of the resolution mode, so its examples take a configuration that is otherwise valid.

| Cache lifetime | Valid? | Why                                     |
| -------------- | ------ | --------------------------------------- |
| none           | Yes    | Not set, it is 30 minutes               |
| 30 minutes     | Yes    | The default, set                        |
| 1 second       | Yes    | Any positive duration                   |
| 0 seconds      | No     | A cached configuration would never last |
| −5 minutes     | No     | A duration must be positive             |
| `soon`         | No     | Not a duration                          |

## Sign-in transaction lifetime

### Properties

SPEC-CONFIG-007 follows from these properties, and SPEC-CONFIG-005 from these and those under
[what valid system configuration gives](#what-valid-system-configuration-gives):

- The sign-in transaction lifetime is optional in every resolution mode, and the same for every tenant.
- The default sign-in transaction lifetime is 10 minutes.
- A sign-in transaction lifetime that is set must be a positive duration no longer than the default sign-in transaction
  lifetime. System configuration with any other value is not valid. Configuration may shorten a sign-in transaction's
  life but never extend it, so no sign-in transaction stays open longer than the design was reviewed for.
- Users would notice the sign-in transaction lifetime: a user who takes longer than it at the identity provider is sent
  back to sign in again. It is kept free to change, not promised, because its value is tuning and its upper bound is a
  security choice that may move.

### Named examples

The sign-in transaction lifetime is independent of the resolution mode, so its examples take a configuration that is
otherwise valid.

| Sign-in transaction lifetime | Valid? | Why                                          |
| ---------------------------- | ------ | -------------------------------------------- |
| none                         | Yes    | Not set, it is 10 minutes                    |
| 10 minutes                   | Yes    | The default, set                             |
| 2 minutes                    | Yes    | Shorter than the default                     |
| 1 second                     | Yes    | Any positive duration up to the default      |
| 10 minutes 1 second          | No     | Never longer than the default, by any amount |
| 11 minutes                   | No     | Never longer than the default                |
| 0 seconds                    | No     | A sign-in transaction would never be live    |
| −1 minute                    | No     | A duration must be positive                  |
| `soon`                       | No     | Not a duration                               |
| empty                        | No     | Present but empty is invalid                 |

## Session store address and password

### Properties

SPEC-CONFIG-009 follows from the third property; the others are the rules for the session store settings that
SPEC-CONFIG-004 applies:

- The session store address is required in every resolution mode and has no default: a deployment with no session store
  can admit no session, so a default address would only hide a missing setting.
- A session store address names a host, as a hostname, an IPv4 address or an IPv6 address, with an optional port. An
  IPv6 address is written in brackets when a port follows it. A port is digits from 1 to 65535, written without leading
  zeros. Letter case doesn't matter. A port of 0 or with leading zeros is refused, because an operator writes the
  address once and a stray zero is more likely a slip than a choice; a request host is written by clients, so tenant
  resolution tolerates leading zeros. How the address is written around its host and port, such as a scheme in front,
  and the session store's other options are not decided here. Operators would notice which addresses are refused; this
  is kept free to change, because the form belongs to how a deployment reaches its store.
- A session store address never carries a user name or password: one that does is invalid, as tenant resolution refuses
  a request host that carries credentials. The session store password is its own setting, so a credential sits only in a
  credential setting and the address is never one. Operators would notice this choice, since they write the address. It
  is kept free to change, not promised, because PREETS-OPS-010 AC4 already promises what operators rely on, no
  credential in what a failed start reports, and an address that never carries a user name or password can be shown when
  the session store is the service that failed.
- The session store password is optional, so a session store that asks for none needs none. Whether a store asks for a
  password is a deployment's choice, so this is kept free to change. A set password must not be empty, as every set
  setting must not be. These rules never judge a password by whether the session store accepts it (SPEC-CONFIG-008).

### Named examples

The session store settings are independent of the resolution mode, so these examples take a configuration that is
otherwise valid.

| Session store address            | Session store password | Valid? | Why                                              |
| -------------------------------- | ---------------------- | ------ | ------------------------------------------------ |
| `store.example.test`             | none                   | Yes    | A host, and no password                          |
| `store.example.test:6379`        | set                    | Yes    | A host and a port                                |
| `Store.Example.Test`             | none                   | Yes    | Letter case doesn't matter                       |
| `192.0.2.10:6379`                | none                   | Yes    | An IPv4 address is a host                        |
| `[2001:db8::10]:6379`            | none                   | Yes    | An IPv6 address, in brackets before a port       |
| `2001:db8::10`                   | none                   | Yes    | An IPv6 address with no port                     |
| `2001:db8::10:6379`              | none                   | Yes    | An IPv6 address with no brackets has no port     |
| none                             | set                    | No     | Every deployment needs its session store         |
| empty                            | none                   | No     | Present but empty is invalid                     |
| `store.example.test:99999`       | none                   | No     | A port is from 1 to 65535                        |
| `store.example.test:port`        | none                   | No     | A port is digits                                 |
| `store.example.test:0`           | none                   | No     | A port is from 1 to 65535                        |
| `store.example.test:06379`       | none                   | No     | A port has no leading zeros                      |
| `:6379`                          | none                   | No     | An address names a host                          |
| `user:secret@store.example.test` | none                   | No     | An address never carries a user name or password |
| `not a host`                     | none                   | No     | Not a host                                       |
| `store.example.test`             | empty                  | No     | A set password must not be empty                 |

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

### Named examples

Each example is otherwise valid.

| Setting                                    | What it names                          | Valid? | Why                                        |
| ------------------------------------------ | -------------------------------------- | ------ | ------------------------------------------ |
| Session store address `store.example.test` | The session store does not answer      | Yes    | Whether a service answers is not a value   |
| Session store password set                 | The session store refuses the password | Yes    | A refused password is the service's answer |
| Session store password set                 | The session store asks for no password | Yes    | An unneeded password is still a value      |
| Configuration directory named              | The directory does not exist           | Yes    | Usability is decided for each request      |

## What valid system configuration gives

### Properties

The configuration directory is given by its name only. Whether it is usable is decided for each request, as
[outcomes.md](../tenant_resolution/outcomes.md) decides it, so a directory that is missing at startup never stops a
deployment from starting, as SPEC-PIPE-002 in the [pipeline](../pipeline.md) requires.

SPEC-CONFIG-001 follows from these properties:

- Valid system configuration gives the stages after Validate system configuration its resolution mode, the name of its
  configuration directory, its cache lifetime, its sign-in transaction lifetime and its session store address and
  password, and also its base hostname in host mode and its static alias in static mode.
- It gives no setting its resolution mode does not use: no static alias in host mode and no base hostname in static
  mode, whatever was set. A stage acts only on what it is given, so an unused setting never changes what a stage does.
  This keeps a leftover static alias from ever standing in for a host that selects no alias in host mode, so a
  request that names no tenant never gets the static tenant's configuration, which PREETS-TENANT-003 promises.

SPEC-CONFIG-002 follows from these properties:

- The cache lifetime given is the one the system configuration sets, or the default cache lifetime, 30 minutes as
  PREETS-TENANT-004 sets it, when it sets none. Setting 30 minutes and setting none give the same cache lifetime.
- Every cached configuration lasts the cache lifetime given, counted as
  [tenant resolution's rules](../tenant_resolution/rules.md#taking-tenant-configuration) count it.

SPEC-CONFIG-005 also follows from these properties:

- The sign-in transaction lifetime given is the one the system configuration sets, or the default sign-in transaction
  lifetime when it sets none. Setting 10 minutes and setting none give the same sign-in transaction lifetime.
- Every sign-in transaction lasts the sign-in transaction lifetime given, from the start that
  [sign-in's rules](../sign_in/rules.md#starting-a-sign-in-transaction) record.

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

Valid system configuration gives only settings a stage uses, so two that differ only in unused settings give the same
settings in the same states, and no stage can behave differently for them (SPEC-CONFIG-001).

```alloy
-- SPEC-CONFIG-001
check unusedSettingIsNeverGiven {
  all c: SystemConfiguration | valid[c] implies given[c] in usedByAStage[c]
  all c, d: SystemConfiguration | valid[c] and valid[d] and differOnlyInUnused[c, d] implies {
    given[c] = given[d]
    all s: given[c] | c.state[s] = d.state[s]
  }
} for 3
```

### Named examples

Every example sets a configuration directory, which is given by its name, and a session store address, which is given
as set.

| Resolution mode | Settings                                                  | Gives                                                              | Why                                    |
| --------------- | --------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------- |
| Host            | Base hostname `example.test`, static alias `springfield`  | Host mode, base hostname `example.test`, cache lifetime 30 minutes | An unused static alias is not given    |
| Host            | Base hostname `example.test`, static alias `Spring field` | Host mode, base hostname `example.test`, cache lifetime 30 minutes | An unused invalid static alias neither |
| Static          | Static alias `springfield`, base hostname `example..test` | Static mode, static alias `springfield`, cache lifetime 30 minutes | An unused base hostname is not given   |
| Host            | Base hostname `example.test`, no cache lifetime           | Host mode, base hostname `example.test`, cache lifetime 30 minutes | The default cache lifetime             |
| Host            | Base hostname `example.test`, cache lifetime 30 minutes   | Host mode, base hostname `example.test`, cache lifetime 30 minutes | The same as setting none               |
| Host            | Base hostname `example.test`, cache lifetime 1 second     | Host mode, base hostname `example.test`, cache lifetime 1 second   | The cache lifetime set                 |
| Host            | Base hostname `Example.Test`                              | Host mode, base hostname `Example.Test`, cache lifetime 30 minutes | The base hostname is given as set      |

The last row gives the base hostname as it was set. Selecting a tenant alias ignores its letter case, as the
[named examples](../tenant_resolution/rules.md#named-examples) for a base hostname written `Example.Test` show.

Each example above sets no sign-in transaction lifetime, so each also gives 10 minutes. Whatever the other settings,
the sign-in transaction lifetime is given like this:

| Sign-in transaction lifetime | Gives      | Why                                      |
| ---------------------------- | ---------- | ---------------------------------------- |
| none                         | 10 minutes | The default sign-in transaction lifetime |
| 10 minutes                   | 10 minutes | The same as setting none                 |
| 2 minutes                    | 2 minutes  | The sign-in transaction lifetime set     |

### Behaves the same

SPEC-CONFIG-001: each pair of rows differs only in an unused setting, and its requests end the same.

| Resolution mode | Settings                                                 | Request host             | Outcome                             |
| --------------- | -------------------------------------------------------- | ------------------------ | ----------------------------------- |
| Host            | Base hostname `example.test`, static alias `springfield` | `example.test`           | No alias selected: tenant not found |
| Host            | Base hostname `example.test`                             | `example.test`           | No alias selected: tenant not found |
| Static          | Static alias `springfield`, base hostname `example.test` | `riverside.example.test` | `springfield` selected              |
| Static          | Static alias `springfield`                               | `riverside.example.test` | `springfield` selected              |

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
- With no known resolution mode, no stage can apply its mode's rule, so the base hostname and the static alias are used
  by no stage and never named. Every setting that no resolution mode decides, such as the configuration directory, both
  lifetimes and the session store settings, is still named when invalid.

### What invalid system configuration names, in the model

What is named is exactly each setting a stage requires that is unset and each setting a stage uses that is invalid,
read from the stage table, so it never depends on a setting no stage uses. With no known resolution mode, neither the
base hostname nor the static alias is ever named (SPEC-CONFIG-006).

```alloy
-- SPEC-CONFIG-006
check namesExactlyTheOffendingSettings {
  all c: SystemConfiguration | named[c] =
    { s: Setting | some st: Stage | s in stageRequires[c, st] and c.state[s] = SettingUnset }
    + { s: Setting | some st: Stage | s in stageUses[c, st] and c.state[s] = SettingInvalid }
  all c, d: SystemConfiguration | differOnlyInUnused[c, d] implies named[c] = named[d]
  all c: SystemConfiguration | no c.mode implies no named[c] & (BaseHostname + StaticAlias)
} for 3
```

### Named examples

Each example sets a valid session store address and otherwise only what its row names.

| Resolution mode | Configuration directory | Other settings                                                                                    | Names                                                       | Why                                    |
| --------------- | ----------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------- |
| Host            | named                   | Sign-in transaction lifetime 11 minutes                                                           | Base hostname, sign-in transaction lifetime                 | A missing setting and an invalid one   |
| Host            | named                   | Base hostname `example..test`, cache lifetime 0 seconds, sign-in transaction lifetime `soon`      | Base hostname, cache lifetime, sign-in transaction lifetime | Every invalid setting, not the first   |
| Host            | named                   | Base hostname `example.test`, static alias `Spring field`, sign-in transaction lifetime 0 seconds | Sign-in transaction lifetime                                | An unused setting is never named       |
| `subdomain`     | none                    | Base hostname `example..test`                                                                     | Resolution mode, configuration directory                    | No known mode uses the base hostname   |
| Static          | empty                   | Static alias `springfield`                                                                        | Configuration directory                                     | An empty directory is named as invalid |

SPEC-CONFIG-010: each example shows what is named and the values that never appear beside it. Each example is otherwise
valid.

| Settings                                                             | Names                        | Never carries                    | Why                                         |
| -------------------------------------------------------------------- | ---------------------------- | -------------------------------- | ------------------------------------------- |
| Session store address `user:secret@store.example.test`               | Session store address        | `user:secret@store.example.test` | An invalid value can hold a credential      |
| Session store password empty                                         | Session store password       | Any value                        | A credential setting's value is never given |
| Session store password `secret`, sign-in transaction lifetime `soon` | Sign-in transaction lifetime | `soon`, `secret`                 | No value at all, invalid or valid           |
| Base hostname `example..test`                                        | Base hostname                | `example..test`                  | Not even a value that holds no credential   |

## Witnesses

Valid system configuration in each mode, invalid system configuration that names several settings at once, and
system configuration with no known resolution mode show the facts are satisfiable and each outcome is reachable.

```alloy
run validInHostMode { some c: SystemConfiguration | valid[c] and c.mode = HostMode } for 3
run validInStaticMode { some c: SystemConfiguration | valid[c] and c.mode = StaticMode } for 3
run namesSeveralSettings { some c: SystemConfiguration | #named[c] >= 3 } for 3
run noKnownMode { some c: SystemConfiguration | c.state[Mode] = SettingInvalid and some named[c] - Mode } for 3
```

## Limits

- **Alloy checks are exhaustive within scope 3.** SPEC-TENANT-020, SPEC-CONFIG-001, 003, 004 and 006 are checked over
  every system configuration up to three at once: every setting's state is a one-atom signature, so three configurations
  hold every pair a check compares and one more. A setting's value is not modeled; the model takes each setting's state
  as given.
- **Rules, not models.** SPEC-TENANT-027 and SPEC-CONFIG-002, 005, 007, 008, 009 and 010 are about a setting's value or
  what is shown, so they are properties and named examples, reviewed and not tool-checked, for tests of the code to
  derive from. So are the named examples for the checked claims.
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
