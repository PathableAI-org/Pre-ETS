# Tenant resolution

One deployment serves every tenant. Each request that needs a tenant gets exactly one, from its request host in host
mode or from the static alias in static mode, before any tenant-dependent behavior runs. When it can't, the request ends
as tenant not found, which looks like any missing page, or as a configuration failure, which is a defect for the
operators to fix. A request takes its tenant configuration from its own copy, the configuration cache or its tenant
file, and keeps one from start to finish; an operator's edit reaches later requests within one cache lifetime. Terms are
in the root [`GLOSSARY.md`](../../../GLOSSARY.md#tenants).

Actors: requests, served at the same time by the containers of one deployment; the configuration cache those
containers share; and the operator who maintains the tenant files and system configuration, and edits tenant files
while requests run.

## Claim map

| ID              | Claim                                                                                                                                                                                                                                                                                                                 | Shape       | Serves                                                                 | Held by                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------- | ----------------------------- |
| SPEC-TENANT-001 | In host mode, a request host selects alias _a_ exactly when, ignoring letter case, one final dot and a port that is empty or from 0 to 65535, it is _a_, a dot, and the base hostname, where _a_ is a hostname label                                                                                                  | Computation | PREETS-TENANT-003 AC5, design constraints                              | rules.md                      |
| SPEC-TENANT-002 | In static mode, every request selects the static alias, whatever its host                                                                                                                                                                                                                                             | Computation | PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC5                           | rules.md                      |
| SPEC-TENANT-003 | Every request that tenant resolution runs for has exactly one resolution outcome: resolved, tenant not found or configuration failure                                                                                                                                                                                 | Computation | PREETS-TENANT-004 AC2, AC4, AC6; PREETS-TENANT-005 AC1, AC2; design    | outcomes.md                   |
| SPEC-TENANT-007 | No tenant-dependent behavior runs for a request before tenant resolution has resolved that request                                                                                                                                                                                                                    | Order       | PREETS-TENANT-003 AC2, AC4; PREETS-TENANT-005 AC3                      | [pipeline.md](../pipeline.md) |
| SPEC-TENANT-008 | System configuration is valid exactly when it names host mode or static mode as its resolution mode and names a configuration directory, plus a hostname as the base hostname in host mode or a tenant alias as the static alias in static mode, and a cache lifetime, when it names one, that is a positive duration | Computation | PREETS-TENANT-003 AC3, design constraints; PREETS-TENANT-004 AC2, AC11 | rules.md                      |
| SPEC-TENANT-010 | No request for tenant-independent behavior ever waits on tenant resolution                                                                                                                                                                                                                                            | Order       | PREETS-TENANT-003 AC4                                                  | [pipeline.md](../pipeline.md) |
| SPEC-TENANT-011 | A request whose selected alias has a tenant file never ends as tenant not found                                                                                                                                                                                                                                       | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5                      | outcomes.md                   |
| SPEC-TENANT-012 | In host mode, a request whose host selects no alias always ends as tenant not found, whatever the state of the configuration directory                                                                                                                                                                                | Computation | PREETS-TENANT-005 AC1                                                  | outcomes.md                   |
| SPEC-TENANT-013 | A request with a selected alias ends as tenant not found only when the configuration directory is usable                                                                                                                                                                                                              | Computation | PREETS-TENANT-004 AC2, AC5; PREETS-TENANT-005 AC2                      | outcomes.md                   |
| SPEC-TENANT-014 | In static mode, no request ever ends as tenant not found                                                                                                                                                                                                                                                              | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5                      | outcomes.md                   |
| SPEC-TENANT-015 | A request that finds no cached configuration for its selected alias, and whose selected tenant file is unreadable or malformed, always ends as configuration failure                                                                                                                                                  | Computation | PREETS-TENANT-004 AC6, AC9; PREETS-TENANT-005 AC5                      | outcomes.md                   |
| SPEC-TENANT-016 | A request whose selected alias has a readable tenant file in a usable configuration directory always ends resolved                                                                                                                                                                                                    | Computation | PREETS-TENANT-003 AC4; PREETS-TENANT-004 AC1, AC3                      | outcomes.md                   |
| SPEC-TENANT-017 | In host mode, a request that finds no cached configuration for its selected alias, and whose host selects an alias with no tenant file in a usable configuration directory, always ends as tenant not found                                                                                                           | Computation | PREETS-TENANT-004 AC5, AC9; PREETS-TENANT-005 AC2                      | outcomes.md                   |
| SPEC-TENANT-018 | No request ever uses a tenant configuration read from a tenant file named for a different alias than its selected alias                                                                                                                                                                                               | Actors      | PREETS-TENANT-003 AC1, AC4; PREETS-TENANT-004 AC1                      | cache.md                      |
| SPEC-TENANT-019 | Every tenant-dependent step of one request uses the same tenant configuration                                                                                                                                                                                                                                         | Actors      | PREETS-TENANT-004 AC8                                                  | cache.md                      |
| SPEC-TENANT-020 | A request that resolves more than one cache lifetime after an edit to its selected tenant file never uses the tenant configuration from before that edit                                                                                                                                                              | Actors      | PREETS-TENANT-004 AC7                                                  | cache.md                      |
| SPEC-TENANT-021 | After a tenant file is added or fixed, no later request ever ends as tenant not found or configuration failure because of an earlier request's outcome                                                                                                                                                                | Actors      | PREETS-TENANT-004 AC9; PREETS-TENANT-005 AC2                           | cache.md                      |
| SPEC-TENANT-022 | No request ever ends as tenant not found or configuration failure because the configuration cache is unavailable                                                                                                                                                                                                      | Actors      | PREETS-TENANT-004 AC10                                                 | cache.md                      |

## Limits

- **Host parsing is a rule, not a model.** rules.md states SPEC-TENANT-001, 002 and 008 as properties and named
  examples, reviewed and not tool-checked, for property tests to derive from. outcomes.md and cache.md take the alias a
  host selects as given.
- **Alloy checks are exhaustive within scope 3.** outcomes.md says why three atoms hold every case its claims tell
  apart. The pipeline checks are over its fixed table.
- **The cache model's bounds.** cache.md says why its constants suffice: two tenant aliases, two requests at a time, a
  cache lifetime of 2 ticks, and two versions of springfield's tenant file, the only one edited. Its TLC check covers
  every state within them, for any length of time; its simulation is sampled. Three requests at a time, or edits to
  both tenants' files, are not checked exhaustively.
- **Time is discrete in cache.md.** A tick stands for any span, so the bound SPEC-TENANT-020 checks is in whole cache
  lifetimes, and how a tenant file's read time is measured is for the code to keep.
- **Outcomes are not responses.** The requirements own how each resolution outcome is answered; that is not checked
  here.
- **Outcomes are for requests that find no cached configuration.** outcomes.md decides the outcome from the tenant
  files as a request reads them; cache.md decides when a request reads them. cache.md folds every file and directory
  failure into one broken file, since none is ever cached.
- **Which configuration a resolved request carries is defined in outcomes.md and claimed in cache.md.** outcomes.md
  hands over what the selected alias's readable tenant file holds, and SPEC-TENANT-018 says it is never another
  alias's. A request that ends in a failure outcome carries no configuration.
- **Not modeled:** a request's tenant over flows of several requests, such as sign-in and its return; an order among
  the configurations of successive requests, which may go back to an older one within a cache lifetime; the cache
  losing its entries in an outage; and checking a session's tenant against the request's tenant.
- **Assumed, not modeled:** containers that share a configuration cache share one configuration directory, and an
  operator replaces a tenant file whole, so each read sees one whole file.
- **Data lookups are not a pipeline row.** Any data lookup is tenant-dependent, but the pipeline's handlers name only
  authenticated pages and sign-in, so SPEC-TENANT-007 is checked for those two.
- **The pipeline proves order only.** Its checks show that serving needs valid system configuration and that
  tenant-dependent handlers need a resolved tenant. What makes system configuration valid is the rule SPEC-TENANT-008,
  and that each real handler accepts the evidence the table gives it is for the code to show.
- **Not covered:** secrets in tenant configuration (PREETS-SECURITY-001), ingress protection (PREETS-INFRA-001), and
  secrets typed into allowed text fields.
