---
title: Process start
---

# Process start: does each stage get the settings it needs?

This composition file proves the hand-over at process start. It opens the
[system configuration](../model/system_configuration.md) mechanism, the [request pipeline](../pipeline.md) and every
contribution to the mechanism: [tenant resolution's settings](../model/tenancy.md) with the deployment that reads them,
[sign-in's](../sign_in/settings.md), [the session store's](../model/session_store.md) and
[telemetry's](../model/telemetry.md). The stages that use settings are the request stages of the
[request pipeline](../pipeline.md) and Start telemetry of the [startup pipeline](../startup.md); this file opens the
request pipeline, which opens the startup pipeline, so it sees both. A claim about the whole set of settings is here, because a contribution checked alone sees only its
own settings. Each claim's sentence is in the [process start claims](../README.md#process-start-claims) and the
[system configuration claims](../README.md#system-configuration-claims).

## Settings each stage requires and uses

Each stage after Validate system configuration requires some settings of the
[system configuration](../model/system_configuration.md#every-setting-a-stage-uses) and uses others, as each contribution
lists them in its stage table: [tenant resolution's](../tenant_resolution/settings.md#the-stages-that-use-them),
[sign-in's](../sign_in/settings.md#the-stages-that-use-it),
[the session store's](../model/session_store.md#the-stages-that-use-them) and
[telemetry's](../model/telemetry.md#the-stage-that-uses-them). This file opens every contribution, so it is where the
hand-over between them and the stages is checked. Here the table hangs off the pipelines' own stages.
Select tenant requires the resolution mode in every system configuration, and reads it even when it is not a known mode,
to tell that no mode's rule applies. Each contribution states its rules per setting, not per stage, so the checks below
compare two encodings of one design, and a wrong row in either breaks them.

Every command here runs with an explicit scope for each extension point: `10 Setting` for the ten settings the
contributions declare (the resolution mode, base hostname, static alias, configuration directory, cache lifetime,
sign-in transaction lifetime, session store address, session store password, collector endpoint and collector headers),
`4 Owner` for their four setting owners
and `2 SystemConfiguration`, because SPEC-CONFIG-001, 003, 006 and 013 compare system configurations in pairs: two that
differ only in an unused setting, or only in the value of a setting another depends on. One configuration cannot show
either difference, and no check compares more than two. Values are not one signature, so each value type gets the 2 atoms
of `for 2`. The scopes name `config/SystemConfiguration`, the mechanism's configuration, because the startup
pipeline, which this file opens through the request pipeline, also names its root evidence system configuration.

```alloy
module system/start
open model/system_configuration as config
open pipeline
open model/tenancy
open sign_in/settings
open model/session_store
open model/telemetry

fun stageRequires[c: config/SystemConfiguration, st: Stage]: set Setting {
  (st = SelectTenant => Mode + (mode[c] = HostMode => BaseHostname else none)
                          + (mode[c] = StaticMode => StaticAlias else none) else none)
    + (st = TakeTenantConfiguration => ConfigurationDirectory else none)
    + (st in sessionStoreStages => SessionStoreAddress else none)
    + (st = StartTelemetry => CollectorEndpoint else none)
}

fun stageUses[c: config/SystemConfiguration, st: Stage]: set Setting {
  stageRequires[c, st]
    + (st = TakeTenantConfiguration => CacheLifetime else none)
    + (st in sessionStoreStages => SessionStorePassword else none)
    + (st = ConsumeSignInTransaction => SignInTransactionLifetime else none)
    + (st = StartTelemetry => CollectorHeaders else none)
}

fun sessionStoreStages: set Stage {
  AdmitSession + MatchSignInTransaction + ConsumeSignInTransaction + EstablishSession
}

fun usedByAStage[c: config/SystemConfiguration]: set Setting {
  { s: Setting | some st: Stage | s in stageUses[c, st] }
}

pred differOnlyInUnused[c, d: config/SystemConfiguration] {
  mode[c] = mode[d]
  all s: usedByAStage[c] | c.state[s] = d.state[s]
}
```

Every contribution keeps to the rules the producer's own checks of SPEC-CONFIG-006 assume: a setting is required or
used according to the values of the settings it depends on alone, and while one of them gives no value it is neither.
A contribution whose rule read another setting, or named the base hostname while the resolution mode is unknown, fails
this check.

```alloy
-- SPEC-CONFIG-006
check contributionsKeepToTheProducer { keepsToTheProducer } for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

SPEC-CONFIG-013: every setting depends only on settings with its own setting owner, and is required or used according to
their values alone. Only this file opens every contribution, so only here can a setting that depends on another
setting owner's setting be seen. A base hostname required because of the session store password fails this check,
whether or not its contribution lists the password among the settings it depends on. Keeping each setting owner's
settings to itself lets each be read, and changed, without another's: changing a session store setting never makes a
tenant resolution setting needed. An operator would notice this choice. It is kept free to change, so that a later rule
may make one setting owner's setting needed because of another's, such as a session store password required only when
sign-in's transaction lifetime is set.

```alloy
-- SPEC-CONFIG-013
check settingsFollowOnlyTheirOwnOwner {
  all s: Setting | s.dependsOn.owner in s.owner
  followsWhatItDependsOn
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration

-- SPEC-CONFIG-013
run aDependencyDecidesWhetherRequired {
  some c, d: config/SystemConfiguration, s: Setting | some s.dependsOn and s in c.required and s not in d.required
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

Valid system configuration leaves no stage without a setting it requires or with an invalid setting it uses, and gives
every stage each setting it uses.

```alloy
-- SPEC-CONFIG-004
check everyStageGetsItsSettings {
  all c: config/SystemConfiguration, st: Stage | valid[c] implies {
    all s: stageRequires[c, st] | c.state[s] != SettingUnset
    all s: stageUses[c, st] | c.state[s] != SettingInvalid
    all s: stageUses[c, st] | some c.given[s] or (c.state[s] = SettingUnset and no s.default)
  }
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

Two system configurations that differ only in settings no stage uses are both valid or both invalid, and name the same
settings. What is named is read from this table: each setting a stage requires that is unset, and each setting a stage
uses that is invalid.

```alloy
-- SPEC-CONFIG-003
check unusedSettingNeverMakesInvalid {
  all c, d: config/SystemConfiguration | differOnlyInUnused[c, d] implies (valid[c] iff valid[d])
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

SPEC-CONFIG-006: what is named is read from the stage table, as above. With no known resolution mode, no stage can
apply its mode's rule, so the base hostname and the static alias are used by no stage and never named. Every setting
that no resolution mode decides, such as the configuration directory, both lifetimes, the session store settings and telemetry's settings, is
still named when invalid. This claim is about the whole set of settings, so it is held here and not in tenant
resolution's contribution, which sees only its own settings.

```alloy
-- SPEC-CONFIG-006
check namesReadFromTheStageTable {
  all c: config/SystemConfiguration | named[c] =
    { s: Setting | some st: Stage | s in stageRequires[c, st] and c.state[s] = SettingUnset }
    + { s: Setting | some st: Stage | s in stageUses[c, st] and c.state[s] = SettingInvalid }
  all c, d: config/SystemConfiguration | differOnlyInUnused[c, d] implies named[c] = named[d]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

Valid system configuration gives only settings some stage uses, so no stage is given a setting it does not use. That it
gives every setting a stage uses is checked under SPEC-CONFIG-004 above.

```alloy
-- SPEC-CONFIG-001
check unusedSettingIsNeverGiven {
  all c: config/SystemConfiguration | valid[c] implies c.given.univ in usedByAStage[c]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

## What each consumer takes as given

Each consumer states its need as a predicate over its own names, in its own file, and reads the value through `given`.
Each bridge claim assumes valid system configuration and concludes one consumer's need, so a bridge claim fails when a
consumer forgot to require what it takes, or accepts a value the system configuration never gives it. Each cites the
claim for the setting it bridges: SPEC-CONFIG-011 for the resolution mode, whose rule is in the
[tenancy model](../model/tenancy.md), SPEC-CONFIG-002 for the cache lifetime and SPEC-CONFIG-005 for the sign-in
transaction lifetime, whose claims this is the given half of, and SPEC-CONFIG-004 for every other consumer need.

The bridges citing SPEC-CONFIG-004 conclude a given value; [Limits](#limits) says how that follows from SPEC-CONFIG-004.

Valid system configuration is the hand-over from Validate system configuration to Select tenant, and tenancy's need
`hasModeRule` is what Select tenant takes from it: a known resolution mode and the setting that mode's rule applies.

```alloy
-- SPEC-CONFIG-011
check everyModeHasItsSettings {
  all c: config/SystemConfiguration | valid[c] implies hasModeRule[c]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration

-- SPEC-CONFIG-004
check startGivesConfigurationDirectory {
  all c: config/SystemConfiguration | valid[c] implies hasDirectory[c]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration

-- SPEC-CONFIG-002
check startGivesCacheLifetime {
  all c: config/SystemConfiguration | valid[c] implies hasCacheLifetime[c]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration

-- SPEC-CONFIG-005
check startGivesSignInTransactionLifetime {
  all c: config/SystemConfiguration | valid[c] implies hasSignInTransactionLifetime[c]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration

-- SPEC-CONFIG-004
check startGivesSessionStoreAddress {
  all c: config/SystemConfiguration | valid[c] implies hasSessionStoreAddress[c]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

## Named examples

These examples combine more than one setting owner's settings, so they sit here, where every setting owner's settings meet. Each
setting owner's own examples are in its contribution, and the rules they illustrate in the
[system configuration](../model/system_configuration.md).

SPEC-CONFIG-004: each example sets a valid configuration directory, session store address and collector endpoint, and
changes only what its row names.

| Resolution mode | Other settings                                             | Sign-in transaction lifetime | Valid? | Why                                                |
| --------------- | ---------------------------------------------------------- | ---------------------------- | ------ | -------------------------------------------------- |
| Host            | Base hostname `example.test`                               | none                         | Yes    | No stage requires the sign-in transaction lifetime |
| Host            | Base hostname `example.test`                               | `soon`                       | No     | Sign-in uses its lifetime in every resolution mode |
| Static          | Static alias `springfield`                                 | 0 seconds                    | No     | Sign-in uses its lifetime in every resolution mode |
| Host            | Base hostname `example..test`                              | 2 minutes                    | No     | A valid lifetime never makes up for an invalid one |
| Host            | Base hostname empty                                        | none                         | No     | Present but empty is invalid                       |
| Host            | Base hostname `example.test`, cache lifetime empty         | none                         | No     | An empty cache lifetime is not the default         |
| Host            | Base hostname `example.test`, static alias empty           | none                         | Yes    | An unused setting is ignored, even empty           |
| Host            | Base hostname `example.test`, session store password empty | none                         | No     | A password that is set must not be empty           |
| Static          | Static alias `springfield`, collector endpoint unset       | none                         | No     | Telemetry needs its collector in every mode        |
| Static          | Static alias `springfield`, collector headers empty        | none                         | No     | Headers that are set must not be empty             |

SPEC-CONFIG-006: each example sets a valid session store address and collector endpoint, and otherwise only what its
row names.

| Resolution mode | Configuration directory | Other settings                                                                                    | Names                                                       | Why                                    |
| --------------- | ----------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------- |
| Host            | named                   | Sign-in transaction lifetime 11 minutes                                                           | Base hostname, sign-in transaction lifetime                 | A missing setting and an invalid one   |
| Host            | named                   | Base hostname `example..test`, cache lifetime 0 seconds, sign-in transaction lifetime `soon`      | Base hostname, cache lifetime, sign-in transaction lifetime | Every invalid setting, not the first   |
| Host            | named                   | Base hostname `example.test`, static alias `Spring field`, sign-in transaction lifetime 0 seconds | Sign-in transaction lifetime                                | An unused setting is never named       |
| `subdomain`     | none                    | Base hostname `example..test`                                                                     | Resolution mode, configuration directory                    | No known mode uses the base hostname   |
| Static          | empty                   | Static alias `springfield`                                                                        | Configuration directory                                     | An empty directory is named as invalid |
| Host            | named                   | Base hostname `example..test`, collector endpoint `collector.example.test:4318`                   | Base hostname, collector endpoint                           | Telemetry's settings are named too     |

SPEC-CONFIG-010: each example shows what is named and the values that never appear beside it. Each example is otherwise
valid.

| Settings                                                             | Names                        | Never carries                                                                    | Why                                         |
| -------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------- |
| Session store address `user:secret@store.example.test`               | Session store address        | `user:secret@store.example.test`                                                 | An invalid value can hold a credential      |
| Session store password empty                                         | Session store password       | Any value                                                                        | A credential setting's value is never shown |
| Session store password `secret`, sign-in transaction lifetime `soon` | Sign-in transaction lifetime | `soon`, `secret`                                                                 | No value at all, invalid or valid           |
| Base hostname `example..test`                                        | Base hostname                | `example..test`                                                                  | Not even a value that holds no credential   |
| Collector endpoint `https://user:secret@collector.example.test`      | Collector endpoint           | `https://user:secret@collector.example.test`, `collector.example.test`, `secret` | An invalid value can hold a credential      |
| Collector headers set, sign-in transaction lifetime `soon`           | Sign-in transaction lifetime | The headers, `soon`                                                              | No value at all, invalid or valid           |

SPEC-CONFIG-008: each example is otherwise valid.

| Setting                                    | What it names                          | Valid? | Why                                        |
| ------------------------------------------ | -------------------------------------- | ------ | ------------------------------------------ |
| Session store address `store.example.test` | The session store does not answer      | Yes    | Whether a service answers is not a value   |
| Session store password set                 | The session store refuses the password | Yes    | A refused password is the service's answer |
| Session store password set                 | The session store asks for no password | Yes    | An unneeded password is still a value      |
| Configuration directory named              | The directory does not exist           | Yes    | Usability is decided for each request      |
| Collector endpoint valid                   | The collector does not answer          | Yes    | Whether a service answers is not a value   |
| Collector headers set                      | The collector refuses the headers      | Yes    | A refused header is the collector's answer |

## Witnesses

Two different system configurations that differ only in an unused setting exist, so the checks of SPEC-CONFIG-001, 003
and 006 that assume it are not vacuous.

```alloy
-- SPEC-CONFIG-001, SPEC-CONFIG-003, SPEC-CONFIG-004, SPEC-CONFIG-006
run twoConfigurationsDifferOnlyInUnused {
  some disj c, d: config/SystemConfiguration | differOnlyInUnused[c, d] and c.state != d.state and valid[c]
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

A valid system configuration in each known resolution mode exists, so the bridges are not vacuous.

```alloy
-- SPEC-CONFIG-002, SPEC-CONFIG-004, SPEC-CONFIG-005, SPEC-CONFIG-011
run validStartInHostMode {
  some c: config/SystemConfiguration | valid[c] and mode[c] = HostMode
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration

-- SPEC-CONFIG-002, SPEC-CONFIG-004, SPEC-CONFIG-005, SPEC-CONFIG-011
run validStartInStaticMode {
  some c: config/SystemConfiguration | valid[c] and mode[c] = StaticMode
} for 2 but 10 Setting, 4 Owner, 2 config/SystemConfiguration
```

## Limits

- **A given value follows from the mechanism.** The bridges citing SPEC-CONFIG-004 for the configuration directory and
  the session store address, and the third line of `everyStageGetsItsSettings`, conclude that a stage is given a value.
  That follows from SPEC-CONFIG-004 and the mechanism's `givenIsWhatUsedSettingsHold`: a used valid setting gives a
  value.
- **The session store password and the collector headers need no bridge.** Each is optional with no default, so no
  stage takes it as given, and when it is set and valid the mechanism gives it; telemetry's own file checks the
  headers half of SPEC-TELEMETRY-004.
- **The collector endpoint needs no bridge here.** Telemetry's own check of SPEC-TELEMETRY-001 holds that valid system
  configuration gives it, since no other setting owner's setting bears on it. That Start telemetry is the stage it
  reaches is this file's stage table, reviewed against telemetry's: no check here fails if Start telemetry's row is
  moved to another stage, since every check reads the settings the table names, not which stage names them.
