---
title: Tenant resolution outcomes
---

# Tenant resolution: does every request get exactly one outcome, and the right one?

Tenant resolution ends every request in one resolution outcome, as the glossary defines it. This file states the
design as an outcome table and checks SPEC-TENANT-003, 011, 013, 014, 023, 027, 029, 030 and 034, from the
[claim map](README.md#claim-map), against it.

## What the model holds

A deployment has one resolution mode, a static alias in static mode, and a configuration directory that is usable or
not. Each tenant file is named for one tenant alias, and the directory holds at most one file named for each alias. A
tenant file is unreadable, malformed, or valid, and a valid file holds one tenant configuration. A tenant exists
exactly when its alias has a tenant file; there is no separate list of tenants.

Every request here finds no cached configuration for its selected alias, so it reads the tenant files as they are.
When a request does that is [cache.md](cache.md)'s question; a request that finds a cached configuration is resolved
with it, and the claims about cached configuration are held there.

How a request host selects an alias is the rule SPEC-TENANT-025 in [rules.md](rules.md). This model takes its result as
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
sig ValidFile extends TenantFile { holds: one TenantConfiguration }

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
fact filesNamedByAlias {
  Deployment.tenantFiles = ~namedFor
}
```

Only a deployment that started with valid system configuration serves requests, and valid static mode names a static
alias. This fact assumes both claims, SPEC-PIPE-001 in the [pipeline](../pipeline.md) and SPEC-TENANT-026 in
[rules.md](rules.md); it checks neither.

```alloy
-- assumes SPEC-TENANT-026, SPEC-PIPE-001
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

This is the design. Each row has a condition and the outcome it gives.

- Resolution checks the request host before it touches the configuration directory. A host that selects no alias is
  tenant not found even while the directory is unusable, so a domain that doesn't exist always looks like one (row 1).
  Once an alias is selected, an unusable directory is a configuration failure, because resolution can't tell whether
  the tenant exists (row 2).
- A tenant that exists with an unreadable or malformed tenant file is our defect, so it is a configuration failure, not
  a missing page (rows 5 and 6).
- In static mode the static alias always names a tenant, so a missing file for it is a configuration failure (row 4).

| Row | Mode   | Condition                                         | Outcome                            |
| --- | ------ | ------------------------------------------------- | ---------------------------------- |
| 1   | Host   | The host selects no alias                         | Tenant not found                   |
| 2   | Either | An alias is selected; the directory is unusable   | Configuration failure              |
| 3   | Host   | Usable directory; the selected alias has no file  | Tenant not found                   |
| 4   | Static | Usable directory; the static alias has no file    | Configuration failure              |
| 5   | Either | Usable directory; the selected file is unreadable | Configuration failure              |
| 6   | Either | Usable directory; the selected file is malformed  | Configuration failure              |
| 7   | Either | Usable directory; the selected file is valid      | Resolved, with what the file holds |

```alloy
pred row1[r: Request, d: DirectoryState] { Deployment.mode = HostMode and no r.hostAlias }
pred row2[r: Request, d: DirectoryState] { some selectedAlias[r] and d = Unusable }
pred row3[r: Request, d: DirectoryState] { Deployment.mode = HostMode and some r.hostAlias and d = Usable and no selectedFile[r] }
pred row4[r: Request, d: DirectoryState] { Deployment.mode = StaticMode and d = Usable and no selectedFile[r] }
pred row5[r: Request, d: DirectoryState] { d = Usable and selectedFile[r] in UnreadableFile and some selectedFile[r] }
pred row6[r: Request, d: DirectoryState] { d = Usable and selectedFile[r] in MalformedFile and some selectedFile[r] }
pred row7[r: Request, d: DirectoryState] { d = Usable and selectedFile[r] in ValidFile and some selectedFile[r] }
```

Each row takes the directory state as a parameter, so a check can ask what the table gives the same request in either
state. A request's outcomes are those of every row whose condition holds in its deployment's directory state, and its
configuration is whatever those rows hand over. Only row 7 hands one over. The facts don't say a request has exactly
one outcome; the checks derive it.

```alloy
fun tableOutcome[r: Request, d: DirectoryState]: set ResolutionOutcome {
    (row1[r, d] => TenantNotFound else none)
  + (row2[r, d] => ConfigurationFailure else none)
  + (row3[r, d] => TenantNotFound else none)
  + (row4[r, d] => ConfigurationFailure else none)
  + (row5[r, d] => ConfigurationFailure else none)
  + (row6[r, d] => ConfigurationFailure else none)
  + (row7[r, d] => Resolved else none)
}

fact outcomeTable { all r: Request | r.outcome = tableOutcome[r, Deployment.directory] }

fact configurationHandedOver {
  all r: Request | r.configuration = (row7[r, Deployment.directory] => selectedFile[r].holds else none)
}
```

## Checks

Each check quantifies over every request in every deployment within scope, in both modes and both directory states.
None of them names a row: each states what a reader expects of the outcomes, so a wrong row fails it.

SPEC-TENANT-003: `one r.outcome` holds only if exactly one row's condition matches each request, so the rows never miss
a case and never overlap.

```alloy
-- SPEC-TENANT-003
assert exactlyOneOutcome { all r: Request | one r.outcome }
-- SPEC-TENANT-003
check exactlyOneOutcome for 3 but 1 Request
```

SPEC-TENANT-011: `some selectedFile[r]` means the selected alias has a tenant file in the directory, whatever its
state.

```alloy
-- SPEC-TENANT-011
assert existingTenantNeverLooksMissing {
  all r: Request | some selectedFile[r] implies TenantNotFound not in r.outcome
}
-- SPEC-TENANT-011
check existingTenantNeverLooksMissing for 3 but 1 Request
```

SPEC-TENANT-027: the check asks the table for the same request with the directory usable and unusable, so a row that
consulted the directory for a host that selects no alias would fail it.

```alloy
-- SPEC-TENANT-027
assert unknownHostIgnoresDirectory {
  all r: Request | (Deployment.mode = HostMode and no r.hostAlias)
    implies tableOutcome[r, Usable] = tableOutcome[r, Unusable]
}
-- SPEC-TENANT-027
check unknownHostIgnoresDirectory for 3 but 1 Request
```

SPEC-TENANT-013: `some selectedAlias[r]` covers both modes; in static mode the static alias is always selected.

```alloy
-- SPEC-TENANT-013
assert notFoundOnlyWhenAbsenceIsKnown {
  all r: Request | (TenantNotFound in r.outcome and some selectedAlias[r]) implies Deployment.directory = Usable
}
-- SPEC-TENANT-013
check notFoundOnlyWhenAbsenceIsKnown for 3 but 1 Request
```

SPEC-TENANT-014: over every request of a static-mode deployment.

```alloy
-- SPEC-TENANT-014
assert staticModeNeverNotFound {
  Deployment.mode = StaticMode implies no r: Request | TenantNotFound in r.outcome
}
-- SPEC-TENANT-014
check staticModeNeverNotFound for 3 but 1 Request
```

SPEC-TENANT-034: in host mode with a usable directory, a request with no tenant file names no tenant, so it looks like
a missing page and is never a defect for the operators to fix.

```alloy
-- SPEC-TENANT-034
assert unknownTenantIsNeverFailure {
  all r: Request | (Deployment.mode = HostMode and Deployment.directory = Usable and no selectedFile[r])
    implies ConfigurationFailure not in r.outcome
}
-- SPEC-TENANT-034
check unknownTenantIsNeverFailure for 3 but 1 Request
```

SPEC-TENANT-029: a resolved request carries what a valid file named for its own selected alias holds. The check
finds that file by its name, not through the table's own lookup, so a table that handed over another file's
configuration breaks it.

```alloy
-- SPEC-TENANT-029
assert resolvedCarriesOwnTenant {
  all r: Request | Resolved in r.outcome
    implies (some f: ValidFile | f.namedFor = selectedAlias[r] and r.configuration = f.holds)
}
-- SPEC-TENANT-029
check resolvedCarriesOwnTenant for 3 but 1 Request
```

SPEC-TENANT-030: a request whose selected alias has a valid file, in a usable directory, ends resolved and in no
failure outcome.

```alloy
-- SPEC-TENANT-030
assert validFileResolves {
  all r: Request | (selectedFile[r] in ValidFile and some selectedFile[r] and Deployment.directory = Usable)
    implies r.outcome = Resolved
}
-- SPEC-TENANT-030
check validFileResolves for 3 but 1 Request
```

SPEC-TENANT-023: a request that ends in either failure outcome carries no configuration, so no fallback tenant reaches
it.

```alloy
-- SPEC-TENANT-023
assert failureCarriesNoConfiguration {
  all r: Request | r.outcome in TenantNotFound + ConfigurationFailure implies no r.configuration
}
-- SPEC-TENANT-023
check failureCarriesNoConfiguration for 3 but 1 Request
```

## Scope

Requests don't interact in this model, so every check runs with one request; the witnesses keep three, because
`twoTenantsResolved` needs two. Host mode needs three aliases (two tenants, and an alias with no tenant file), and
static mode two (the static alias, and another alias for the host to name). Three tenant files let one deployment
hold a valid, an unreadable and a malformed file at once. Scope 3 covers all of these, and every check is exhaustive within it.

## Witnesses

Two requests for two tenants in host mode are both resolved, each with its own tenant's configuration, and the two
configurations differ, so the checks are not true only of a world with one tenant.

```alloy
-- SPEC-TENANT-003, SPEC-TENANT-029, SPEC-TENANT-030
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
-- SPEC-TENANT-002
run staticIgnoresHost {
  Deployment.mode = StaticMode
  some r: Request, f: ValidFile {
    Resolved in r.outcome
    r.hostAlias != Deployment.staticAlias
    f.namedFor = Deployment.staticAlias and r.configuration = f.holds
  }
} for 3
```

In host mode with an unusable directory, a host that selects no alias is tenant not found.

```alloy
-- SPEC-TENANT-027, SPEC-TENANT-023
run notFoundDuringOutage {
  Deployment.mode = HostMode and Deployment.directory = Unusable
  some r: Request | no r.hostAlias and TenantNotFound in r.outcome
} for 3
```

A host alias with no tenant file in a usable directory is tenant not found, so SPEC-TENANT-013 is not true only because
no selected alias ever ends that way.

```alloy
-- SPEC-TENANT-013
run hostAliasWithoutFileIsNotFound {
  Deployment.mode = HostMode and Deployment.directory = Usable
  some r: Request | some r.hostAlias and no selectedFile[r] and TenantNotFound in r.outcome
} for 3
```

Each configuration-failure row is reachable on its own: an outage, an unreadable file and a malformed file in host
mode, and an outage and a missing static alias file in static mode.

```alloy
-- SPEC-TENANT-011, SPEC-TENANT-034, SPEC-TENANT-023
run unreadableFileIsFailure {
  Deployment.directory = Usable
  some r: Request | selectedFile[r] in UnreadableFile and some selectedFile[r] and ConfigurationFailure in r.outcome
} for 3
-- SPEC-TENANT-011, SPEC-TENANT-034
run malformedFileIsFailure {
  Deployment.mode = HostMode and Deployment.directory = Usable
  some r: Request | selectedFile[r] in MalformedFile and some selectedFile[r] and ConfigurationFailure in r.outcome
} for 3
-- SPEC-TENANT-013
run outageWithHostAliasIsFailure {
  Deployment.mode = HostMode and Deployment.directory = Unusable
  some r: Request | some r.hostAlias and ConfigurationFailure in r.outcome
} for 3
-- SPEC-TENANT-014
run outageInStaticModeIsFailure {
  Deployment.mode = StaticMode and Deployment.directory = Unusable
  some r: Request | ConfigurationFailure in r.outcome
} for 3
-- SPEC-TENANT-014
run staticAliasWithoutFileIsFailure {
  Deployment.mode = StaticMode and Deployment.directory = Usable
  some r: Request | no selectedFile[r] and ConfigurationFailure in r.outcome
} for 3
```
