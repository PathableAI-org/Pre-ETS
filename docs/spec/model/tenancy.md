---
title: Tenancy model
---

# Tenancy: the tenants a deployment serves

This shared model declares what a deployment holds: its resolution mode, its configuration directory and the tenant
files in it. Feature files that reason about tenants open it, as [outcomes.md](../tenant_resolution/outcomes.md) does.

## What the model holds

A deployment has one resolution mode, a static alias in static mode, and a configuration directory that is usable or
not. Each tenant file is named for one tenant alias, and the directory holds at most one file named for each alias. A
tenant file is unreadable, malformed, or well-formed, and a well-formed file holds one tenant configuration. A
well-formed file in a usable directory is a valid tenant file, as the glossary defines it. A tenant exists exactly when
its alias has a tenant file; there is no separate list of tenants.

```alloy
module model/tenancy
open model/system_configuration

sig TenantAlias {}
sig TenantConfiguration {}

abstract sig DirectoryState {}
one sig Usable, Unusable extends DirectoryState {}

abstract sig TenantFile { namedFor: one TenantAlias }
sig UnreadableFile, MalformedFile extends TenantFile {}
sig WellFormedFile extends TenantFile { holds: one TenantConfiguration }

one sig Deployment {
  configuration: one SystemConfiguration,
  mode: one ResolutionMode,
  staticAlias: lone TenantAlias,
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
the [pipeline](../pipeline.md); it does not check it. The deployment's resolution mode and static alias are what its
valid [system configuration](system_configuration.md) gives: the static alias only in static mode, and only when its
state is valid. The static alias's value is a tenant alias, which the system configuration model does not hold, so the
alias itself is chosen here.

```alloy
-- assumes SPEC-PIPE-001
fact servingDeploymentIsValid { valid[Deployment.configuration] }

-- kept by Validate system configuration's hand-over of what valid system configuration gives
fact deploymentHasWhatConfigurationGives {
  Deployment.mode = Deployment.configuration.mode
  some Deployment.staticAlias iff
    (StaticAlias in given[Deployment.configuration] and Deployment.configuration.state[StaticAlias] = SettingValid)
}
```

So a serving deployment in static mode always has its static alias (SPEC-TENANT-020), which selecting a tenant alias in
static mode needs.

```alloy
-- SPEC-TENANT-020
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
