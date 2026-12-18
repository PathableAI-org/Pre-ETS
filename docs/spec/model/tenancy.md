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

sig TenantAlias {}
sig TenantConfiguration {}

abstract sig ResolutionMode {}
one sig HostMode, StaticMode extends ResolutionMode {}

abstract sig DirectoryState {}
one sig Usable, Unusable extends DirectoryState {}

abstract sig TenantFile { namedFor: one TenantAlias }
sig UnreadableFile, MalformedFile extends TenantFile {}
sig WellFormedFile extends TenantFile { holds: one TenantConfiguration }

one sig Deployment {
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

Only a deployment that started with valid system configuration serves requests, and valid static mode names a static
alias. This fact assumes both claims, SPEC-PIPE-001 in the [pipeline](../pipeline.md) and SPEC-TENANT-020 in
[system_configuration.md](system_configuration.md); it checks neither.

```alloy
-- assumes SPEC-TENANT-020, SPEC-PIPE-001
fact servingDeploymentIsValid { Deployment.mode = StaticMode implies one Deployment.staticAlias }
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
