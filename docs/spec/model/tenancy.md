---
title: Tenancy model
---

# Tenancy: the tenants a deployment serves

This shared model declares what a deployment holds: its resolution mode, its configuration directory and the tenant
files in it. Feature files that reason about tenants open it.

## The deployment's settings

This model contributes the deployment's settings to the [system configuration](system_configuration.md), an exception
to keeping every contribution in a feature file. The deployment this model describes reads its resolution mode and
static alias through `given`, and the shared request model reads them, so the settings are contributed here, not in the
file that states their value rules. Their value rules and named examples are in
[tenant resolution's settings](../tenant_resolution/settings.md), which holds no Alloy. This contribution constrains
`required`, `used` and `given` of the system configuration for its own settings only.

Tenant resolution owns five settings. The resolution mode and the configuration directory are required in every system
configuration. The base hostname and the static alias depend on the resolution mode: the base hostname is required and
used only in host mode, and the static alias only in static mode, so with no known resolution mode neither is required
or used. The cache lifetime is optional and used in every system configuration, and defaults to the default cache
lifetime.

Each setting gives a value of its own type: a resolution mode, a hostname, a tenant alias, a directory name or a cache
lifetime. The model tells apart the two resolution modes, which decide which settings are required, and the tenant
aliases, which decide which tenant file a static-mode request selects; it does not tell values of the other types apart.

```alloy
module model/tenancy
open model/system_configuration

one sig TenantResolutionOwner extends Owner {}

abstract sig ResolutionMode {}
one sig HostMode, StaticMode extends ResolutionMode {}

sig TenantAlias {}
sig Hostname {}
sig DirectoryName {}
sig CacheLifetimeValue {}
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

fun mode[c: SystemConfiguration]: lone ResolutionMode { c.given[Mode] }

-- kept by Select tenant and Take tenant configuration needing these settings to apply their rules
fact tenantResolutionRequiresAndUses {
  all c: SystemConfiguration {
    Mode + ConfigurationDirectory in c.required
    BaseHostname in c.required iff mode[c] = HostMode
    StaticAlias in c.required iff mode[c] = StaticMode
    CacheLifetime not in c.required
    c.used & owner.TenantResolutionOwner = (c.required & owner.TenantResolutionOwner) + CacheLifetime
  }
}
```

Each mode's rule has what it needs in valid system configuration: host mode a valid base hostname, static mode a valid
static alias (SPEC-CONFIG-011). The model states that need as a predicate over its own names, which the
[composition file](../system/start.md) proves valid system configuration meets. A valid setting is one the
configuration gives, so the predicate reads the setting through `given`.

```alloy
pred hasModeRule[c: SystemConfiguration] {
  some mode[c]
  mode[c] = HostMode implies some c.given[BaseHostname]
  mode[c] = StaticMode implies some c.given[StaticAlias]
}

pred hasDirectory[c: SystemConfiguration] { one c.given[ConfigurationDirectory] }

pred hasCacheLifetime[c: SystemConfiguration] { one c.given[CacheLifetime] }
```

The configuration checks here run for 2, up to two system configurations, which is enough for one resolution mode, one
of its settings and an atom of each value; the deployment check and witnesses run for 3, enough for more than one
tenant alias, so that a static deployment holding other than exactly one static alias could be found.

With no known resolution mode, neither the base hostname nor the static alias is named, whatever its state, because
no mode's rule says whether it is needed (SPEC-CONFIG-006, and the producer's rule for a setting that depends on
another). A resolution mode that is invalid yet still decided which settings are required would name the base hostname
here. This is the resolution mode's instance of the producer's check that a setting depending on an unusable one is
never named.

```alloy
-- SPEC-CONFIG-006
check noKnownModeNamesNoModeSetting {
  all c: SystemConfiguration | c.state[Mode] != SettingValid implies no (BaseHostname + StaticAlias) & named[c]
} for 2
```

A valid unused setting is harmless, and so is an invalid one: valid host mode with an invalid static alias shows the
outcome SPEC-CONFIG-003 exists for. The [composition file](../system/start.md) checks the claim itself against its stage table.

```alloy
-- SPEC-CONFIG-003
run invalidUnusedSettingIsHarmless {
  some c: SystemConfiguration | valid[c] and mode[c] = HostMode and c.state[StaticAlias] = SettingInvalid
} for 2
```

Valid system configuration in each mode, and system configuration with no known resolution mode that still names
other settings, show tenant resolution's settings keep to the producer's rules with each outcome reachable.

```alloy
run validInHostMode { some c: SystemConfiguration | valid[c] and mode[c] = HostMode } for 2
run validInStaticMode { some c: SystemConfiguration | valid[c] and mode[c] = StaticMode } for 2
run noKnownMode { some c: SystemConfiguration | c.state[Mode] = SettingInvalid and some named[c] - Mode } for 2
```

## What the model holds

A deployment has one system configuration, and a configuration directory that is usable or not. Each tenant file is
named for one tenant alias, and the directory holds at most one file named for each alias. A tenant file is unreadable,
malformed, or well-formed, and a well-formed file holds one tenant configuration. A well-formed file in a usable
directory is a valid tenant file, as the glossary defines it. A tenant exists exactly when its alias has a tenant file;
there is no separate list of tenants.

```alloy
sig TenantConfiguration {}

abstract sig DirectoryState {}
one sig Usable, Unusable extends DirectoryState {}

abstract sig TenantFile { namedFor: one TenantAlias }
sig UnreadableFile, MalformedFile extends TenantFile {}
sig WellFormedFile extends TenantFile { holds: one TenantConfiguration }

one sig Deployment {
  configuration: one SystemConfiguration,
  directory: one DirectoryState,
  tenantFiles: TenantAlias -> lone TenantFile
}
```

The directory's files for each alias are the files named for it. With at most one file per alias in the signature, no
two files are named for one alias. This is what a directory of files named by alias enforces.

```alloy
fact filesNamedByAlias {
  Deployment.tenantFiles = ~namedFor
}
```

Only a deployment that started with valid system configuration serves requests. This fact assumes SPEC-PIPE-001 in
the [startup pipeline](../startup.md); it does not check it. The deployment's resolution mode and static alias are what its
valid system configuration gives, read through `given` and never held by a field of the deployment's own.

```alloy
-- assumes SPEC-PIPE-001
fact servingDeploymentIsValid { valid[Deployment.configuration] }

fun mode[d: Deployment]: lone ResolutionMode { mode[d.configuration] }

fun staticAlias[d: Deployment]: lone TenantAlias { d.configuration.given[StaticAlias] }
```

So a serving deployment in static mode always has its static alias (SPEC-CONFIG-011), which selecting a tenant alias in
static mode needs.

```alloy
-- SPEC-CONFIG-011
check staticDeploymentHasStaticAlias { Deployment.mode = StaticMode implies one Deployment.staticAlias } for 3
```

An alias's tenant configuration is what its valid tenant file holds. Two tenant files may hold identical
configuration, so two aliases may have the same one; a comparison of configuration cannot tell them apart.

```alloy
fun configurationOf[a: TenantAlias]: lone TenantConfiguration {
  Deployment.directory = Usable => (a.(Deployment.tenantFiles) & WellFormedFile).holds else none
}
```

## A predicate for checks to assume

Two tenant files may hold identical configuration. A check that must tell which file a configuration came from can
assume this predicate; it is a modeling device, not a constraint of the design, so it is never a fact.

```alloy
pred distinctConfigurations { all disj f, g: WellFormedFile | f.holds != g.holds }
```

## Witness

A deployment in each mode, each with a valid tenant file in a usable directory, shows the facts are satisfiable.

```alloy
run hostDeploymentWithValidFile {
  Deployment.mode = HostMode and Deployment.directory = Usable
  some WellFormedFile
  distinctConfigurations
} for 3
run staticDeploymentWithValidFile {
  Deployment.mode = StaticMode and Deployment.directory = Usable
  some f: WellFormedFile | f.namedFor = Deployment.staticAlias
  distinctConfigurations
} for 3
```
