# Tenant resolution

One deployment serves every tenant. Each request that needs a tenant gets exactly one, from its request host in host mode
or from the static alias in static mode, before any tenant-dependent behavior runs. When it can't, the request ends as
tenant not found, which looks like any missing page, or as a configuration failure, which is a defect for the operators
to fix. Terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md#tenants).

Actors: a request, the deployment that serves it, and the operator who maintains the tenant files and system
configuration.

Out of scope here, and left for later specs: requests that interleave while an operator changes tenant files, caching of
tenant configuration, the tenant diagnostic view's availability and caching (PREETS-TENANT-006 AC5, AC6), secrets in
tenant configuration (PREETS-SECURITY-001), and checking a session's tenant against the request's tenant. Which
configuration the diagnostic view returns, and its failure outcomes, are the outcomes here.

## Claim map

| ID              | Claim                                                                                                                                                                                                                                     | Shape       | Serves                                                                                               | Held by                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------- | ----------------------------- |
| SPEC-TENANT-001 | In host mode, a request host selects alias _a_ exactly when, ignoring letter case, one final dot and a port from 0 to 65535, it is _a_, a dot, and the base hostname, where _a_ is a hostname label; every other host selects no alias    | Computation | PREETS-TENANT-003 AC5, design constraints; design (D3)                                               | rules.md                      |
| SPEC-TENANT-002 | In static mode, every request selects the static alias, whatever its host                                                                                                                                                                 | Computation | PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC5                                                         | rules.md                      |
| SPEC-TENANT-003 | Every request tenant resolution runs for has exactly one resolution outcome: resolved, tenant not found or configuration failure                                                                                                          | Computation | PREETS-TENANT-004 AC2, AC4; PREETS-TENANT-005 AC1, AC2; design (D1, D2)                              | outcomes.md                   |
| SPEC-TENANT-004 | A request's outcome is tenant not found exactly when the deployment is in host mode and either its host selects no alias, or the configuration directory is usable and the selected alias has no tenant file                              | Computation | PREETS-TENANT-004 AC5; PREETS-TENANT-005 AC1, AC2; PREETS-TENANT-006 AC4; design (D1, D2)            | outcomes.md                   |
| SPEC-TENANT-005 | A request's outcome is configuration failure exactly when an alias is selected and the configuration directory is unusable, the static alias has no tenant file in static mode, or the selected tenant file can't be read or is malformed | Computation | PREETS-TENANT-004 AC2, AC4, AC6; PREETS-TENANT-005 AC5; PREETS-TENANT-006 AC4; design (D1, D2)       | outcomes.md                   |
| SPEC-TENANT-006 | A resolved request's tenant configuration is always the content of its own selected alias's tenant file, never another alias's file or a default                                                                                          | Data        | PREETS-TENANT-003 AC4; PREETS-TENANT-004 AC1, AC3; PREETS-TENANT-005 AC3; PREETS-TENANT-006 AC1, AC3 | outcomes.md                   |
| SPEC-TENANT-007 | No tenant-dependent behavior runs for a request before tenant resolution has resolved that request                                                                                                                                        | Order       | PREETS-TENANT-003 AC2, AC4; PREETS-TENANT-005 AC3                                                    | [pipeline.md](../pipeline.md) |
| SPEC-TENANT-008 | System configuration is valid exactly when it names a known resolution mode and a configuration directory, plus a valid hostname as the base hostname in host mode or a valid tenant alias as the static alias in static mode             | Computation | PREETS-TENANT-003 design constraints, PREETS-TENANT-003 AC3, PREETS-TENANT-004 AC2                   | rules.md                      |
| SPEC-TENANT-009 | Retired before merge on 2026-12-07: renumbered SPEC-PIPE-001, the shared pipeline's claim, in the [spec index](../README.md#pipeline-claims). The ID is not reused                                                                        |             |                                                                                                      |                               |
| SPEC-TENANT-010 | Tenant-independent behavior never needs tenant resolution                                                                                                                                                                                 | Order       | PREETS-TENANT-003 AC4                                                                                | [pipeline.md](../pipeline.md) |

## Decisions

- **D1.** A selected tenant file that can't be read or is malformed is a configuration failure, not tenant not found
  (SPEC-TENANT-004, SPEC-TENANT-005). Only a request that names no tenant should look like a missing page. A tenant
  that exists with a broken file is our defect. PREETS-TENANT-004 AC6, PREETS-TENANT-005 AC5 and PREETS-TENANT-006 AC4 were
  changed with this spec to match; before, they made it a 404. Decided while grilling, before any check ran.
- **D2.** Tenant resolution checks the request host before the configuration directory (SPEC-TENANT-004,
  SPEC-TENANT-005). A host that selects no alias is tenant not found even while the directory is unusable, so a domain
  that doesn't exist always looks like one. Once an alias is selected, an unusable directory is a configuration
  failure, because resolution can't tell whether the tenant exists. Forced by two traces from the first check of
  outcomes.md, both in host mode with an unusable directory: a host that selects no alias was tenant not found where
  SPEC-TENANT-005 said configuration failure, and an alias with no tenant file was configuration failure where
  SPEC-TENANT-004 said tenant not found. The claims were corrected; the outcome table did not change.
- **D3.** A tenant alias is a DNS hostname label, and two hosts that DNS treats as the same name select the same
  alias (SPEC-TENANT-001). So letter case and one final dot are ignored, digits are allowed, and a label can't start or
  end with a hyphen or exceed 63 characters. A well-formed port is also ignored, following the
  [multi-tenancy strategy](../../multi-tenancy.md#tenant-selection). A host with a path, credentials or an out-of-range
  port selects no alias. PREETS-TENANT-003 AC5 and its design constraints were changed with this spec to match. The
  strategy's letters and hyphens still need widening to digits. Decided in review: a host whose alias is a valid hostname label should reach its tenant, and a host
  whose alias is not one never can.

## Evidence

- **Checked in Alloy, exhaustive within scope:** SPEC-TENANT-003 in outcomes.md, at scope 3. SPEC-TENANT-004 to 006
  are checked there too, but only for agreement between their wording and the outcome table (see Limits). SPEC-TENANT-007
  and 010, and the shared SPEC-PIPE-001, in [pipeline.md](../pipeline.md), over its fixed table.
- **Witnesses**, each found: two tenants resolved with different configurations, static mode resolving a request
  whose host names another alias, and every row that gives a failure
  outcome reached on its own, including tenant not found during a directory outage (D2), a host alias with no tenant
  file, a directory outage in static mode, and unreadable and malformed files (D1). Every handler is reachable.
- **Planted bugs**, each caught by the check named:
  - SPEC-TENANT-003: row 3 without its usable-directory condition, so a host alias with no tenant file during a
    directory outage matches both rows 2 and 3, caught by `exactlyOneOutcome`.
  - SPEC-TENANT-004: row 1 applied in both modes, caught by `notFoundExactlyWhenNoTenant`.
  - SPEC-TENANT-005: a malformed file gives tenant not found, caught by `failureExactlyWhenConfigurationUnusable`.
  - SPEC-TENANT-006: row 7 hands over the host alias's file instead of the selected one, caught by
    `resolvedWithOwnFile`.
  - SPEC-TENANT-007: a shortcut stage from a raw request to a resolved tenant, and separately sign-in accepting a
    selected alias, each caught by `tenantDependentNeedsResolvedTenant`.
  - SPEC-PIPE-001: start deployment needs system configuration instead of valid system configuration, caught by
    `servedOnlyAfterStart`.
  - SPEC-TENANT-010: tenant-independent handlers accept a selected alias, caught by
    `tenantIndependentSkipsResolution`.
  - SPEC-TENANT-006: the directory allowed more than one file for an alias, caught by `exactlyOneOutcome`,
    `failureExactlyWhenConfigurationUnusable` and `resolvedWithOwnFile`.
- **Reviewed, not tool-checked:** SPEC-TENANT-001, 002 and 008, as properties and named examples in rules.md.

## Limits

- **What the outcome checks prove.** In a snapshot of one request, only SPEC-TENANT-003 is a true derivation: the rows
  of the outcome table never miss a case and never overlap. SPEC-TENANT-004 to 006 check that their wording agrees with
  the table, which is how D2 was found. They can't catch a design wrong in another way. A request getting another
  request's tenant needs two requests interleaving, and is the next spec's behavior model.
- **Host parsing is a rule, not a model.** rules.md states SPEC-TENANT-001, 002 and 008 as properties and named
  examples, for property tests to derive from. outcomes.md takes the alias a host selects as given.
- **Outcomes are not HTTP statuses.** Tenant not found maps to 404 and the ordinary missing-page experience
  (PREETS-TENANT-005 AC4), and configuration failure maps to 500. The mapping and the page are in the requirements and
  are not checked here.
- **One request at a time.** outcomes.md is a snapshot: tenant files don't change while a request is resolved, and
  requests don't interleave. Interleaved requests for two tenants (PREETS-TENANT-003 AC1, PREETS-TENANT-004 AC1) and
  operator edits during a request are the next spec's behavior model.
- **The pipeline proves order only.** Its checks show that serving needs valid system configuration and that
  tenant-dependent handlers need a resolved tenant. What makes system configuration valid is the rule SPEC-TENANT-008,
  and that each real handler accepts the evidence the table gives it is for the code to show.
- **Startup checks only the system configuration.** Validating every tenant file at startup, so a bad file stops a
  rollout, is wanted later and needs a requirement first. A static deployment whose static alias has no tenant file
  still starts, and each request is a configuration failure.
- **Not covered:** the diagnostic view's content, availability and caching headers (PREETS-TENANT-006), secrets in
  tenant configuration (PREETS-SECURITY-001), ingress protection (PREETS-INFRA-001), and secrets typed into allowed
  text fields.
- **Check sizes.** `for 3` caps each top-level signature at three atoms; outcomes.md's header says why three is the
  smallest that holds every case. Each check is exhaustive within that scope. The pipeline checks are over its fixed
  table.
