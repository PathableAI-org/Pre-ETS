---
title: Tenancy model
---

# Tenancy: the tenants a deployment serves

This request-phase model declares what a deployment holds that requests read: the environment it runs in, its
configuration directory's state and the tenant files in it. Feature files that reason about tenants open it. The
deployment's settings are not here: tenant resolution's [settings](../tenant_resolution/settings.md) contribute them to
the startup phase's system configuration, and the [request environment](environment.md) holds what a request reads of
them.

## What the model holds

A deployment has one environment, and a configuration directory that is usable or not. Each tenant file is
named for one tenant alias, and the directory holds at most one file named for each alias. A tenant file is unreadable,
malformed, or well-formed, and a well-formed file holds one tenant configuration. A well-formed file in a usable
directory is a valid tenant file, as the glossary defines it. A tenant exists exactly when its alias has a tenant file;
there is no separate list of tenants.

```alloy
module request/tenancy
open request/environment

sig TenantConfiguration {}

abstract sig DirectoryState {}
one sig Usable, Unusable extends DirectoryState {}

abstract sig TenantFile { namedFor: one TenantAlias }
sig UnreadableFile, MalformedFile extends TenantFile {}
sig WellFormedFile extends TenantFile { holds: one TenantConfiguration }

one sig Deployment {
  environment: one Environment,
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

The deployment's resolution mode and static alias are what its environment holds, read through the environment and
never held by a field of the deployment's own. A claim about a deployment that depends on the environment having them
takes `wellFormed[Deployment.environment]` in its antecedent.

```alloy
fun mode[d: Deployment]: lone ResolutionMode { d.environment.mode }

fun staticAlias[d: Deployment]: lone TenantAlias { d.environment.staticAlias }
```

So a well-formed environment in static mode always has its static alias (SPEC-CONFIG-011), which selecting a tenant
alias in static mode needs.

```alloy
-- SPEC-CONFIG-011
check staticDeploymentHasStaticAlias {
  wellFormed[Deployment.environment] implies (Deployment.mode = StaticMode implies one Deployment.staticAlias)
} for 3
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
  wellFormed[Deployment.environment]
  Deployment.mode = HostMode and Deployment.directory = Usable
  some WellFormedFile
  distinctConfigurations
} for 3
run staticDeploymentWithValidFile {
  wellFormed[Deployment.environment]
  Deployment.mode = StaticMode and Deployment.directory = Usable
  some f: WellFormedFile | f.namedFor = Deployment.staticAlias
  distinctConfigurations
} for 3
```
