---
title: Tenant resolution outcomes
---

# Tenant resolution: does every request get exactly one outcome, and the right one?

Tenant resolution ends every request in one resolution outcome: **resolved**, with one tenant's tenant configuration;
**tenant not found**, when the request names no tenant; or **configuration failure**, when a tenant is named but its
configuration can't be used. This file states the design as an outcome table, and checks that the table gives every
request exactly one outcome (SPEC-TENANT-003), that its two failure outcomes happen exactly when the claims say
(SPEC-TENANT-004, SPEC-TENANT-005), and that a resolved request always gets its own tenant's configuration
(SPEC-TENANT-006).

Every check and witness runs at scope 3, the smallest that holds every case the claims tell apart: in host mode, two
tenants and an alias with no tenant file; two requests, to show two tenants resolved with different configurations;
and three tenant files, so that one deployment can hold a readable, an unreadable and a malformed file at once.

## What the model holds

A deployment has one resolution mode, a static alias in static mode, and a configuration directory that is usable or
not. Each tenant file is named for one tenant alias, and the directory holds at most one file named for each alias. A
tenant file is unreadable, malformed, or readable, and a readable file holds one tenant configuration. A tenant exists exactly when its alias has a tenant file;
there is no separate list of tenants.

How a request host selects an alias is the rule SPEC-TENANT-001 in [rules.md](rules.md). This model takes its result as
given: each request carries the alias its host selects, or none.

```alloy
sig TenantAlias {}
sig TenantConfiguration {}

abstract sig ResolutionMode {}
one sig HostMode, StaticMode extends ResolutionMode {}

abstract sig DirectoryState {}
one sig Usable, Unusable extends DirectoryState {}

abstract sig TenantFile { namedFor: one TenantAlias }
sig UnreadableFile, MalformedFile extends TenantFile {}
sig ReadableFile extends TenantFile { holds: one TenantConfiguration }

one sig Deployment {
  mode: one ResolutionMode,
  staticAlias: lone TenantAlias,
  directory: one DirectoryState,
  tenantFiles: TenantAlias -> lone TenantFile
}

abstract sig ResolutionOutcome {}
one sig Resolved, TenantNotFound, ConfigurationFailure extends ResolutionOutcome {}

sig Request {
  hostAlias: lone TenantAlias,
  outcome: set ResolutionOutcome,
  configuration: set TenantConfiguration
}
```

The directory's files for each alias are the files named for it. With at most one file per alias in the signature, no
two files are named for one alias. This is what a directory of files named by alias enforces.

```alloy
-- SPEC-TENANT-006
fact filesNamedByAlias {
  Deployment.tenantFiles = ~namedFor
}
```

Only a deployment that started with valid system configuration serves requests, and valid static mode names a static
alias. This fact assumes both claims, SPEC-PIPE-001 in the [pipeline](../pipeline.md) and SPEC-TENANT-008 in
[rules.md](rules.md); it checks neither.

```alloy
-- assumes SPEC-TENANT-008, SPEC-PIPE-001
fact servingDeploymentIsValid { Deployment.mode = StaticMode implies one Deployment.staticAlias }
```

The selected alias is the static alias in static mode and the host's alias in host mode (SPEC-TENANT-002). The selected
file is the tenant file of the selected alias, if there is one.

```alloy
fun selectedAlias[r: Request]: lone TenantAlias {
  Deployment.mode = StaticMode => Deployment.staticAlias else r.hostAlias
}

fun selectedFile[r: Request]: lone TenantFile { selectedAlias[r].(Deployment.tenantFiles) }
```

## The outcome table

This is the design. Each row has a condition and the outcome it gives. Resolution checks the host before it touches
the configuration directory, so a request whose host selects no alias is tenant not found even when the directory is
unusable (decision D2 in the [README](README.md)). Rows 5 and 6 follow decision D1.

| Row | Mode   | Condition                                         | Outcome                            |
| --- | ------ | ------------------------------------------------- | ---------------------------------- |
| 1   | Host   | The host selects no alias                         | Tenant not found                   |
| 2   | Either | An alias is selected; the directory is unusable   | Configuration failure              |
| 3   | Host   | Usable directory; the selected alias has no file  | Tenant not found                   |
| 4   | Static | Usable directory; the static alias has no file    | Configuration failure              |
| 5   | Either | Usable directory; the selected file is unreadable | Configuration failure              |
| 6   | Either | Usable directory; the selected file is malformed  | Configuration failure              |
| 7   | Either | Usable directory; the selected file is readable   | Resolved, with what the file holds |

```alloy
pred row1[r: Request] { Deployment.mode = HostMode and no r.hostAlias }
pred row2[r: Request] { some selectedAlias[r] and Deployment.directory = Unusable }
pred row3[r: Request] { Deployment.mode = HostMode and some r.hostAlias and Deployment.directory = Usable and no selectedFile[r] }
pred row4[r: Request] { Deployment.mode = StaticMode and Deployment.directory = Usable and no selectedFile[r] }
pred row5[r: Request] { Deployment.directory = Usable and selectedFile[r] in UnreadableFile and some selectedFile[r] }
pred row6[r: Request] { Deployment.directory = Usable and selectedFile[r] in MalformedFile and some selectedFile[r] }
pred row7[r: Request] { Deployment.directory = Usable and selectedFile[r] in ReadableFile and some selectedFile[r] }
```

A request's outcomes are those of every row whose condition holds, and its configuration is whatever those rows hand
over. Only row 7 hands one over. The facts don't say a request has exactly one outcome: that is SPEC-TENANT-003, which
the checks below derive.

```alloy
-- D1, D2
fact outcomeTable {
  all r: Request | r.outcome =
      (row1[r] => TenantNotFound else none)
    + (row2[r] => ConfigurationFailure else none)
    + (row3[r] => TenantNotFound else none)
    + (row4[r] => ConfigurationFailure else none)
    + (row5[r] => ConfigurationFailure else none)
    + (row6[r] => ConfigurationFailure else none)
    + (row7[r] => Resolved else none)
}

-- D1, SPEC-TENANT-006
fact configurationHandedOver {
  all r: Request | r.configuration = (row7[r] => selectedFile[r].holds else none)
}
```

## Checks

Every request has exactly one outcome: the rows never miss a case and never overlap.

```alloy
-- SPEC-TENANT-003
assert exactlyOneOutcome { all r: Request | one r.outcome }
-- SPEC-TENANT-003
check exactlyOneOutcome for 3
```

Tenant not found happens exactly when, in host mode, the host selects no alias, or the configuration directory is
usable and the selected alias has no tenant file. An unusable directory can't show that a tenant doesn't exist (D2 in the
[README](README.md)).

```alloy
-- SPEC-TENANT-004
assert notFoundExactlyWhenNoTenant {
  all r: Request | TenantNotFound in r.outcome iff
    (Deployment.mode = HostMode and (
      no r.hostAlias
      or (Deployment.directory = Usable and no selectedFile[r])
    ))
}
-- SPEC-TENANT-004
check notFoundExactlyWhenNoTenant for 3
```

Configuration failure happens exactly when an alias is selected and the directory is unusable, the static alias has no
tenant file, or the selected tenant file is unreadable or malformed. A host that selects no alias is tenant not found
even during a directory outage (D2).

```alloy
-- SPEC-TENANT-005
assert failureExactlyWhenConfigurationUnusable {
  all r: Request | ConfigurationFailure in r.outcome iff (
    (some selectedAlias[r] and Deployment.directory = Unusable)
    or (Deployment.mode = StaticMode and no selectedFile[r])
    or (some selectedFile[r] and selectedFile[r] in UnreadableFile + MalformedFile)
  )
}
-- SPEC-TENANT-005
check failureExactlyWhenConfigurationUnusable for 3
```

A request has a tenant configuration only when it is resolved, and then it has exactly one: the one its own selected
alias's tenant file holds. Never another alias's file, and never a default. The assertion names the file by the alias
it is named for, not by the directory lookup the table uses.

```alloy
-- SPEC-TENANT-006
assert resolvedWithOwnFile {
  all r: Request {
    some r.configuration implies Resolved in r.outcome
    Resolved in r.outcome implies (
      one r.configuration
      and some f: ReadableFile | f.namedFor = selectedAlias[r] and r.configuration = f.holds
    )
  }
}
-- SPEC-TENANT-006
check resolvedWithOwnFile for 3
```

## Witnesses

Two requests for two tenants in host mode are both resolved, each with its own tenant's configuration, and the two
configurations differ. The checks above are not true only of a world with one tenant.

```alloy
-- SPEC-TENANT-006
run twoTenantsResolved {
  Deployment.mode = HostMode
  some disj r1, r2: Request {
    Resolved in r1.outcome and Resolved in r2.outcome
    r1.hostAlias != r2.hostAlias
    r1.configuration != r2.configuration
  }
} for 3
```

In static mode, a request whose host names another alias, or none, is resolved with the configuration of the static
alias's file.

```alloy
-- SPEC-TENANT-006
run staticIgnoresHost {
  Deployment.mode = StaticMode
  some r: Request, f: ReadableFile {
    Resolved in r.outcome
    r.hostAlias != Deployment.staticAlias
    f.namedFor = Deployment.staticAlias and r.configuration = f.holds
  }
} for 3
```

In host mode with an unusable directory, a host that selects no alias is still tenant not found (D2).

```alloy
-- SPEC-TENANT-004
run notFoundDuringOutage {
  Deployment.mode = HostMode and Deployment.directory = Unusable
  some r: Request | no r.hostAlias and TenantNotFound in r.outcome
} for 3
```

Each row that gives a failure outcome is reachable on its own, so the claims about them are not true of an empty world.
Rows 1 and 4 have their own witnesses: `notFoundDuringOutage` above and `staticAliasWithoutFileIsFailure` below.

```alloy
-- SPEC-TENANT-004
run hostAliasWithoutFileIsNotFound {
  Deployment.mode = HostMode and Deployment.directory = Usable
  some r: Request | some r.hostAlias and no selectedFile[r] and TenantNotFound in r.outcome
} for 3
-- SPEC-TENANT-005
run outageInStaticModeIsFailure {
  Deployment.mode = StaticMode and Deployment.directory = Unusable
  some r: Request | ConfigurationFailure in r.outcome
} for 3
-- SPEC-TENANT-005
run unreadableFileIsFailure {
  Deployment.directory = Usable
  some r: Request | selectedFile[r] in UnreadableFile and some selectedFile[r] and ConfigurationFailure in r.outcome
} for 3
```

A malformed tenant file is a configuration failure in host mode, not tenant not found (D1), and a static alias with no
tenant file is a configuration failure (row 4).

```alloy
-- SPEC-TENANT-005
run malformedFileIsFailure {
  Deployment.mode = HostMode and Deployment.directory = Usable
  some r: Request | selectedFile[r] in MalformedFile and some selectedFile[r] and ConfigurationFailure in r.outcome
} for 3
-- SPEC-TENANT-005
run staticAliasWithoutFileIsFailure {
  Deployment.mode = StaticMode and Deployment.directory = Usable
  some r: Request | no selectedFile[r] and ConfigurationFailure in r.outcome
} for 3
```
