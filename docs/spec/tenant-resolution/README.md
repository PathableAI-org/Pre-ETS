# Tenant resolution

One deployment serves every tenant. Each request that needs a tenant gets exactly one, from its request host in host
mode or from the static alias in static mode, before any tenant-dependent behavior runs. When it can't, the request ends
as tenant not found, which looks like any missing page, or as a configuration failure, which is a defect for the
operators to fix. A request takes its tenant configuration from the configuration cache or its tenant file, and an
operator's edit reaches every request that starts more than one cache lifetime after it. Terms are
in the root [`GLOSSARY.md`](../../../GLOSSARY.md#tenants).

Actors: requests, served at the same time by the containers of one deployment; the configuration cache those
containers share; and the operator who maintains the tenant files and system configuration, and edits tenant files
while requests run.

## Claim map

| ID              | Claim                                                                                                                                                                                                | Shape       | Serves                                                              | Held by                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| SPEC-TENANT-002 | In static mode, every request selects the static alias, whatever its host                                                                                                                            | Computation | PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC5                        | rules.md                                                             |
| SPEC-TENANT-003 | Every request that tenant resolution runs for has exactly one resolution outcome: resolved, tenant not found or configuration failure                                                                | Computation | PREETS-TENANT-004 AC2, AC4, AC6; PREETS-TENANT-005 AC1, AC2; design | outcomes.md                                                          |
| SPEC-TENANT-007 | No tenant-dependent behavior runs for a request before tenant resolution has resolved that request                                                                                                   | Order       | PREETS-TENANT-003 AC2, AC4; PREETS-TENANT-005 AC3                   | [pipeline.md](../pipeline.md)                                        |
| SPEC-TENANT-010 | No request for tenant-independent behavior ever waits on tenant resolution                                                                                                                           | Order       | PREETS-TENANT-003 AC4                                               | [pipeline.md](../pipeline.md)                                        |
| SPEC-TENANT-011 | A request whose selected alias has a tenant file never ends as tenant not found                                                                                                                      | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5                   | outcomes.md                                                          |
| SPEC-TENANT-013 | A request with a selected alias never ends as tenant not found while the configuration directory is unusable                                                                                         | Computation | PREETS-TENANT-004 AC2, AC5; PREETS-TENANT-005 AC2                   | outcomes.md                                                          |
| SPEC-TENANT-014 | In static mode, no request ever ends as tenant not found                                                                                                                                             | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5                   | outcomes.md                                                          |
| SPEC-TENANT-018 | No request ever uses a tenant configuration read from a tenant file named for a different alias than its selected alias                                                                              | Actors      | PREETS-TENANT-003 AC1, AC4; PREETS-TENANT-004 AC1                   | cache.md, through the cache key; outcomes.md through SPEC-TENANT-027 |
| SPEC-TENANT-019 | Every tenant-dependent behavior of one request uses the same tenant configuration                                                                                                                    | Actors      | PREETS-TENANT-004 AC8                                               | cache.md                                                             |
| SPEC-TENANT-020 | A request that resolves more than one cache lifetime after an edit to the tenant file of its selected alias never uses the tenant configuration from before that edit                                | Actors      | PREETS-TENANT-004 AC7                                               | cache.md                                                             |
| SPEC-TENANT-021 | The configuration cache never holds anything but tenant configuration read from a valid tenant file                                                                                                  | Actors      | PREETS-TENANT-004 AC9; PREETS-TENANT-005 AC2                        | cache.md                                                             |
| SPEC-TENANT-022 | A request that ends as tenant not found or configuration failure never carries a tenant configuration                                                                                                | Computation | PREETS-TENANT-005 AC3; PREETS-TENANT-004 AC2, AC4–AC6               | outcomes.md                                                          |
| SPEC-TENANT-023 | No deployment ever starts with a cache lifetime that is not a positive duration                                                                                                                      | Computation | PREETS-TENANT-004 AC11                                              | rules.md                                                             |
| SPEC-TENANT-024 | Two request hosts that DNS treats as the same name always select the same alias, and no host ever selects an alias that is not a hostname label                                                      | Computation | PREETS-TENANT-003 AC5, design constraints                           | rules.md                                                             |
| SPEC-TENANT-025 | No deployment starts unless every setting its resolution mode requires is present and every setting it uses is valid, and no setting its mode does not use ever stops it from starting               | Computation | PREETS-TENANT-003 AC3, design constraints; PREETS-TENANT-004 AC2    | rules.md                                                             |
| SPEC-TENANT-026 | A host-mode request whose host selects no alias always ends with the same outcome whether the configuration directory is usable or not                                                               | Computation | PREETS-TENANT-005 AC1                                               | outcomes.md                                                          |
| SPEC-TENANT-027 | Every request that finds no cached configuration and ends resolved carries the tenant configuration of its own selected alias's valid tenant file                                                    | Computation | PREETS-TENANT-003 AC4; PREETS-TENANT-004 AC1, AC3                   | outcomes.md                                                          |
| SPEC-TENANT-028 | A request that finds no cached configuration, and whose selected alias has a valid tenant file, never ends as tenant not found or configuration failure                                              | Computation | PREETS-TENANT-003 AC4; PREETS-TENANT-004 AC3                        | outcomes.md                                                          |
| SPEC-TENANT-029 | In host mode, a request host never selects an alias other than the hostname label it carries directly in front of the base hostname, lowercased                                                      | Computation | PREETS-TENANT-003 AC1, AC5                                          | rules.md                                                             |
| SPEC-TENANT-030 | In host mode, every request host that is one hostname label directly in front of the base hostname selects that label, lowercased, whatever its letter case, one final dot or a port from 0 to 65535 | Computation | PREETS-TENANT-003 AC1, AC5                                          | rules.md                                                             |
| SPEC-TENANT-031 | A request whose selected alias has a valid tenant file never ends as tenant not found or configuration failure, whether or not the configuration cache is available                                  | Actors      | PREETS-TENANT-004 AC10                                              | cache.md                                                             |
| SPEC-TENANT-032 | In host mode with a usable configuration directory, a request whose selected alias has no tenant file never ends as configuration failure                                                            | Computation | PREETS-TENANT-005 AC1, AC2                                          | outcomes.md                                                          |
| SPEC-TENANT-033 | A request that finds a cached configuration of its selected alias within its cache lifetime never ends as tenant not found or configuration failure, whatever its tenant file now holds              | Actors      | PREETS-TENANT-004 AC9                                               | cache.md                                                             |

## Limits

- **Host parsing is a rule, not a model.** rules.md states SPEC-TENANT-002, 023 to 025, 029 and 030 as properties and named
  examples, reviewed and not tool-checked, for property tests to derive from. outcomes.md and cache.md take the alias a
  host selects as given.
- **Alloy checks are exhaustive within scope 3.** outcomes.md says why three atoms hold every case its claims tell
  apart. Requests don't interact there, so each check runs with one request. The pipeline checks are over its fixed
  table.
- **The cache model's bounds.** cache.md says why its constants suffice: two tenant aliases, two requests running or
  owing the cache a write at a time, a cache lifetime of 2 ticks, and two versions of springfield's tenant file, the only one edited. Its TLC check covers
  every state within them, for any length of time; its simulation is sampled, 10,000 traces of up to 20 steps from
  seed 0x1. Three requests at a time, or edits to both tenants' files, are not checked.
- **Time is discrete in cache.md.** A tick stands for any span, so the bound SPEC-TENANT-020 checks is in whole cache
  lifetimes. The model takes each read of a tenant file as one instant, and SPEC-TENANT-020 relies on a rule for the
  code: a read's age counts from no later than when the read begins.
- **Outcomes are not responses.** The requirements own how each resolution outcome is answered; that is not checked
  here.
- **Outcomes are for requests that find no cached configuration.** outcomes.md decides the outcome from the tenant
  files as a request reads them; cache.md decides when a request reads them. cache.md folds every file and directory
  failure into one broken file, since none is ever cached. That SPEC-TENANT-003, 011, 013, 014, 022, 026 and 032 also
  hold for a request served from the cache is reviewed, not checked: cache.md ends a request in failure only after it
  reads its tenant file, and SPEC-TENANT-021 keeps failures out of the cache.
- **A configuration served from the cache is claimed in cache.md.** SPEC-TENANT-027 and 028 are for a request that
  reads its tenant file; for a request served from the cache, SPEC-TENANT-018 to 020 say which configuration it uses.
- **Not modeled:** a request's tenant over flows of several requests, such as sign-in and its return; an order among
  the configurations of successive requests, which may go back to an older one within a cache lifetime; the cache
  losing its entries in an outage; and checking a session's tenant against the request's tenant.
- **SPEC-TENANT-018 is checked through the cache key only.** That no request reads another running request's tenant
  configuration, such as through a current tenant a container keeps for every request, is a rule for the code,
  reviewed, not checked; containers are not modeled.
- **Assumed, not modeled:** containers that share a configuration cache share one configuration directory; a container
  holds no tenant configuration between requests; and an operator replaces a tenant file whole, so each read sees one
  whole file.
- **Data lookups are not a pipeline row.** Any data lookup is tenant-dependent, but the pipeline's handlers name only
  authenticated pages and sign-in, so SPEC-TENANT-007 is checked for those two.
- **The pipeline proves order only.** Its checks show that serving needs valid system configuration and that
  tenant-dependent handlers need a resolved tenant. What makes system configuration valid is the rule SPEC-TENANT-025,
  and that each real handler accepts the evidence the table gives it is for the code to show.
- **Not covered:** the Observability obligation of PREETS-TENANT-004, that operators can tell whether a request's
  configuration came from the cache or its tenant file; secrets in tenant configuration (PREETS-SECURITY-001), ingress
  protection (PREETS-INFRA-001), and secrets typed into allowed text fields.
