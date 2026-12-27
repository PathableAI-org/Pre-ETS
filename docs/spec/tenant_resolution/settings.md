---
title: Tenant resolution's settings
---

# Tenant resolution's settings

Tenant resolution's contribution to the [system configuration](../startup/system_configuration.md): the resolution mode,
the base hostname, the static alias, the configuration directory and the cache lifetime. Each has its value rules here
as properties in plain words and tables of named examples, reviewed and not tool-checked, for tests of the code to
derive from. The settings themselves, what each gives and when each is required and used, are Alloy in
[the settings in the model](#the-settings-in-the-model). The values they hold are the value types of the
[request environment](../request/environment.md), so what a start gives and what a request reads are the same atoms.
Each claim's sentence is in the [claim map](README.md#claim-map).

## The stages that use them

The checked encoding of this table is `stageRequires` and `stageUses` in
[system/start.md](../system/start.md#settings-each-stage-requires-and-uses).

| Stage                     | Settings                                                                 |
| ------------------------- | ------------------------------------------------------------------------ |
| Select tenant             | Resolution mode, base hostname in host mode, static alias in static mode |
| Check tenant files        | Resolution mode, static alias in static mode, configuration directory    |
| Take tenant configuration | Configuration directory, cache lifetime                                  |

- SPEC-CONFIG-011 is what SPEC-CONFIG-004 means for Select tenant, tenant resolution's stage.

## The settings in the model

Tenant resolution owns five settings. The resolution mode and the configuration directory are required in every system
configuration. The base hostname and the static alias depend on the resolution mode: the base hostname is required and
used only in host mode, and the static alias only in static mode, so with no known resolution mode neither is required
or used. The cache lifetime is optional and used in every system configuration, and defaults to the default cache
lifetime.

Each setting gives a value of its own type: a resolution mode, a hostname, a tenant alias, a directory name or a cache
lifetime. The model tells apart the two resolution modes, which decide which settings are required, and the tenant
aliases, which decide which tenant file a static-mode request selects; it does not tell values of the other types apart.

```alloy
module tenant_resolution/settings
open startup/system_configuration
open request/environment

one sig TenantResolutionOwner extends Owner {}

one sig DefaultCacheLifetime extends CacheLifetimeValue {}

one sig Mode, ConfigurationDirectory extends Setting {} {
  owner = TenantResolutionOwner and no dependsOn and no default
}
one sig BaseHostname, StaticAlias extends Setting {} {
  owner = TenantResolutionOwner and dependsOn = Mode and no default
}
one sig CacheLifetime extends Setting {} {
  owner = TenantResolutionOwner and no dependsOn and default = DefaultCacheLifetime
}

-- kept by each setting's value rule: a valid setting holds a value of its type
fact tenantResolutionValues {
  all c: SystemConfiguration {
    c.given[Mode] in ResolutionMode
    c.given[BaseHostname] in Hostname
    c.given[StaticAlias] in TenantAlias
    c.given[ConfigurationDirectory] in DirectoryName
    c.given[CacheLifetime] in CacheLifetimeValue
  }
}

fun resolutionMode[c: SystemConfiguration]: lone ResolutionMode { c.given[Mode] }

-- kept by Select tenant and Take tenant configuration needing these settings to apply their rules, and Start
-- deployment needing the directory to report on it
fact tenantResolutionRequiresAndUses {
  all c: SystemConfiguration {
    Mode + ConfigurationDirectory in c.required
    BaseHostname in c.required iff resolutionMode[c] = HostMode
    StaticAlias in c.required iff resolutionMode[c] = StaticMode
    CacheLifetime not in c.required
    c.used & owner.TenantResolutionOwner = (c.required & owner.TenantResolutionOwner) + CacheLifetime
  }
}
```

Each mode's rule has what it needs in valid system configuration: host mode a valid base hostname, static mode a valid
static alias (SPEC-CONFIG-011). The [phase boundary](../system/start.md#what-each-built-environment-holds) checks that every
request environment a valid result builds holds them (`everyBuiltEnvironmentHasItsModeSettings`), and runs a witness
that a result builds an environment in each mode.

The checks and witnesses here run for 2, up to two system configurations, which is enough for one resolution mode, one
of its settings and an atom of each value.

With no known resolution mode, neither the base hostname nor the static alias is named, whatever its state, because
no mode's rule says whether it is needed (SPEC-CONFIG-015, and the producer's rule for a setting that depends on
another). A resolution mode that is invalid yet still decided which settings are required would name the base hostname
here. This is the resolution mode's instance of the producer's check that a setting depending on an unusable one is
never named.

```alloy
-- SPEC-CONFIG-015
check noKnownModeNamesNoModeSetting {
  all c: SystemConfiguration | c.state[Mode] != SettingValid implies no (BaseHostname + StaticAlias) & named[c]
} for 2
```

A valid unused setting is harmless, and so is an invalid one: valid host mode with an invalid static alias shows the
outcome SPEC-CONFIG-003 exists for. The [composition file](../system/start.md) checks the claim itself against its stage table.

```alloy
-- SPEC-CONFIG-003
run invalidUnusedSettingIsHarmless {
  some c: SystemConfiguration | valid[c] and resolutionMode[c] = HostMode and c.state[StaticAlias] = SettingInvalid
} for 2
```

Valid system configuration in each mode, and system configuration with no known resolution mode that still names
other settings, show tenant resolution's settings keep to the producer's rules with each outcome reachable.

```alloy
run validInHostMode { some c: SystemConfiguration | valid[c] and resolutionMode[c] = HostMode } for 2
run validInStaticMode { some c: SystemConfiguration | valid[c] and resolutionMode[c] = StaticMode } for 2
run noKnownMode { some c: SystemConfiguration | c.state[Mode] = SettingInvalid and some named[c] - Mode } for 2
```

## Valid system configuration

### Properties

SPEC-CONFIG-011 and SPEC-CONFIG-003 use these definitions and properties:

- A base hostname is a hostname, as the glossary defines it, but narrower: a value made only of digit labels is
  invalid, an IPv4 address such as `192.0.2.10` included, because no tenant subdomain exists under an IP address. One
  label is enough: `localhost` is a valid base hostname, as local development's `springfield.localhost` needs. Letter
  case doesn't matter, because selecting a tenant alias ([tenant resolution's rules](rules.md#selecting-a-tenant-alias))
  ignores the base hostname's letter case. A base hostname has at most 253 characters.
- Every mode requires a known resolution mode and a configuration directory; host mode also requires a base hostname,
  and static mode a static alias. The cache lifetime is never required. Each required setting is one Select tenant needs
  to apply its mode's rule, and each used setting must be valid for that rule to select only hostname labels. So a
  started deployment never meets a request it has no rule to resolve, as the phase boundary's
  `everyBuiltEnvironmentHasItsModeSettings` checks. Which settings a mode requires is a choice an operator would notice; it is
  kept free to change as resolution modes change.
- Static mode never needs a base hostname, and host mode never needs a static alias. A static alias set in host mode,
  or a base hostname set in static mode, is ignored, whatever its value, so it never makes system configuration
  invalid (SPEC-CONFIG-003). A setting left over from another resolution mode stays harmless, so changing mode never
  needs a cleanup first. An operator would notice this choice. It is kept free to change, so that a later version may
  refuse a setting left over from another resolution mode, to catch a mistyped or half-finished change of mode.
- The resolution mode is written `host` or `static`, in lower case only: `Host` and any other value is invalid. The
  settings are written as the [environment variable table](../system/start.md#the-environment-variables) says, and the
  [shared rules](../startup/system_configuration.md#how-settings-are-written) make leading or trailing whitespace
  invalid in every one of them.
- The configuration directory is valid when it is an absolute path. Whether it exists never decides that.
- A static alias is never corrected: `Springfield` is refused, not lowercased.
- With no known resolution mode, no stage can apply its mode's rule, so the base hostname and the static alias are used
  by no stage and never named. The [process start](../system/start.md#settings-each-stage-requires-and-uses) composition
  says which other settings are still named when invalid.

### Named examples

Each example also sets a valid session store address.

| Resolution mode | Configuration directory | Base hostname       | Static alias   | Valid? | Why                                              |
| --------------- | ----------------------- | ------------------- | -------------- | ------ | ------------------------------------------------ |
| Host            | named                   | `example.test`      | none           | Yes    | Host mode with its base hostname                 |
| Host            | named                   | none                | none           | No     | Host mode needs a base hostname                  |
| Host            | named                   | `example.test`      | `springfield`  | Yes    | An unused static alias is harmless               |
| Host            | named                   | `example.test`      | `Spring field` | Yes    | An unused static alias is ignored                |
| Host            | named                   | `example..test`     | none           | No     | The base hostname must be valid                  |
| Host            | named                   | `localhost`         | none           | Yes    | One label is a hostname                          |
| Host            | named                   | `Example.Test`      | none           | Yes    | Letter case doesn't matter                       |
| Host            | named                   | `example.test.`     | none           | No     | A base hostname has no final dot                 |
| Host            | named                   | `192.0.2.300`       | none           | No     | Only digit labels                                |
| Host            | named                   | `192.0.2.10`        | none           | No     | An IP address has no tenant subdomains           |
| Host            | named                   | `example.test:3000` | none           | No     | A base hostname has no port                      |
| Static          | named                   | `example..test`     | `springfield`  | Yes    | An unused base hostname is ignored               |
| Static          | named                   | none                | `Springfield`  | No     | A static alias is never lowercased               |
| Static          | named                   | none                | `springfield`  | Yes    | Static mode needs no base hostname               |
| Static          | named                   | `example.test`      | none           | No     | Static mode needs a static alias                 |
| Host            | none                    | `example.test`      | none           | No     | Every mode needs a directory                     |
| none            | named                   | `example.test`      | `springfield`  | No     | A resolution mode must be named                  |
| `subdomain`     | named                   | `example.test`      | none           | No     | Not a known resolution mode                      |
| Static          | named                   | none                | `north shore`  | No     | The static alias must be a valid tenant alias    |
| `Host`          | named                   | `example.test`      | none           | No     | A resolution mode is lower case only             |
| `host `         | named                   | `example.test`      | none           | No     | Surrounding whitespace is invalid                |
| Host            | `/etc/tenants`          | `example.test`      | none           | Yes    | An absolute path                                 |
| Host            | `tenants/config`        | `example.test`      | none           | No     | A relative path                                  |
| Host            | named                   | ` example.test`     | none           | No     | Surrounding whitespace is invalid                |
| Host            | empty                   | `example.test`      | none           | No     | Empty is unset, and every mode needs a directory |

## Cache lifetime

### Properties

SPEC-CONFIG-012 follows from these properties:

- The cache lifetime is optional in every resolution mode.
- A cache lifetime that is set must be a positive duration: zero would cache nothing, and a negative or unreadable one
  has no meaning. System configuration with any other value is not valid. An operator would notice which values are
  refused; this is kept free to change because the accepted range may widen, for example to let 0 turn caching off.
- A cache lifetime is written as a duration, as the [shared rules](../startup/system_configuration.md#how-settings-are-written)
  say, such as `30 minutes`. It has no upper bound: PREETS-OPS-005 and PREETS-TENANT-004 promise an edit reaches every request within the
  cache lifetime the deployment sets, whatever it is.

### Named examples

The cache lifetime is independent of the resolution mode, so its examples take a configuration that is otherwise valid.

| Cache lifetime | Valid? | Why                                     |
| -------------- | ------ | --------------------------------------- |
| none           | Yes    | Not set, it is 30 minutes               |
| 30 minutes     | Yes    | The default, set                        |
| 1 second       | Yes    | Any positive duration                   |
| 100000 minutes | Yes    | No upper bound                          |
| 0 seconds      | No     | A cached configuration would never last |
| −5 minutes     | No     | A duration must be positive             |
| `soon`         | No     | Not a duration                          |
| ` 30 minutes`  | No     | Surrounding whitespace is invalid       |

## What valid system configuration gives

### Properties

The configuration directory is given by its name only. Whether it is usable is no part of whether system
configuration is valid (SPEC-CONFIG-008). A start whose directory is not usable fails its
[tenant file check](../startup/tenant_files.md) (SPEC-START-026), and [outcomes.md](outcomes.md) decides it again for each
request.

SPEC-CONFIG-020 follows from these properties:

- Valid system configuration gives the stages after Validate system configuration its resolution mode, the name of its
  configuration directory and its cache lifetime, and also its base hostname in host mode and its static alias in
  static mode.
- It gives no setting its resolution mode does not use: no static alias in host mode and no base hostname in static
  mode, whatever was set. A stage acts only on what it is given, so an unused setting never changes what a stage does.
  This keeps a leftover static alias from ever standing in for a host that selects no alias in host mode, so a
  request that names no tenant never gets the static tenant's configuration (SPEC-TENANT-024), which PREETS-TENANT-005 AC3
  promises.

SPEC-CONFIG-002 follows from these properties:

- The cache lifetime given is the one the system configuration sets, or the default cache lifetime, 30 minutes as
  PREETS-TENANT-004 sets it, when it sets none. Setting 30 minutes and setting none give the same cache lifetime.
- Every cached configuration lasts the cache lifetime given, counted as
  [tenant resolution's rules](rules.md#taking-tenant-configuration) count it.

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
[named examples](rules.md#named-examples) for a base hostname written `Example.Test` show.

### Behaves the same

SPEC-TENANT-002 and SPEC-TENANT-024: each pair of rows differs only in an unused setting, and its requests end the same.

| Resolution mode | Settings                                                 | Request host             | Outcome                             |
| --------------- | -------------------------------------------------------- | ------------------------ | ----------------------------------- |
| Host            | Base hostname `example.test`, static alias `springfield` | `example.test`           | No alias selected: tenant not found |
| Host            | Base hostname `example.test`                             | `example.test`           | No alias selected: tenant not found |
| Static          | Static alias `springfield`, base hostname `example.test` | `riverside.example.test` | `springfield` selected              |
| Static          | Static alias `springfield`                               | `riverside.example.test` | `springfield` selected              |

## Limits

- **Rules, not models.** The value rules and named examples here are reviewed and not tool-checked, for tests of the
  code to derive from. The [settings in the model](#the-settings-in-the-model) tell apart the two
  resolution modes and the tenant aliases, and no other values.
