# Tenant resolution

One deployment serves every tenant. Each request that needs a tenant gets exactly one, from its request host in host mode
or from the static alias in static mode, before any tenant-dependent behavior runs. When it can't, the request ends as
tenant not found, which looks like any missing page, or as a configuration failure, which is a defect for the operators
to fix. Terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md#tenants).

Actors: a request, the deployment that serves it, and the operator who maintains the tenant files and system
configuration.

## Claim map

| ID              | Claim                                                                                                                                                                                                                                           | Shape       | Serves                                                                        | Held by                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------- | ----------------------------- |
| SPEC-TENANT-001 | In host mode, a request host selects alias _a_ exactly when, ignoring letter case, one final dot and a port that is empty or from 0 to 65535, it is _a_, a dot, and the base hostname, where _a_ is a hostname label                            | Computation | PREETS-TENANT-003 AC5, design constraints                                     | rules.md                      |
| SPEC-TENANT-002 | In static mode, every request selects the static alias, whatever its host                                                                                                                                                                       | Computation | PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC5                                  | rules.md                      |
| SPEC-TENANT-003 | Every request that tenant resolution runs for has exactly one resolution outcome: resolved, tenant not found or configuration failure                                                                                                           | Computation | PREETS-TENANT-004 AC2, AC4, AC6; PREETS-TENANT-005 AC1, AC2; design           | outcomes.md                   |
| SPEC-TENANT-007 | No tenant-dependent behavior runs for a request before tenant resolution has resolved that request                                                                                                                                              | Order       | PREETS-TENANT-003 AC2, AC4; PREETS-TENANT-005 AC3                             | [pipeline.md](../pipeline.md) |
| SPEC-TENANT-008 | System configuration is valid exactly when it names host mode or static mode as its resolution mode and names a configuration directory, plus a hostname as the base hostname in host mode or a tenant alias as the static alias in static mode | Computation | PREETS-TENANT-003 AC3, design constraints; PREETS-TENANT-004 AC2              | rules.md                      |
| SPEC-TENANT-010 | No request for tenant-independent behavior ever waits on tenant resolution                                                                                                                                                                      | Order       | PREETS-TENANT-003 AC4                                                         | [pipeline.md](../pipeline.md) |
| SPEC-TENANT-011 | A request whose selected alias has a tenant file never ends as tenant not found                                                                                                                                                                 | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5; PREETS-TENANT-006 AC4      | outcomes.md                   |
| SPEC-TENANT-012 | In host mode, a request whose host selects no alias always ends as tenant not found, whatever the state of the configuration directory                                                                                                          | Computation | PREETS-TENANT-005 AC1; PREETS-TENANT-006 AC4                                  | outcomes.md                   |
| SPEC-TENANT-013 | A request with a selected alias ends as tenant not found only when the configuration directory is usable                                                                                                                                        | Computation | PREETS-TENANT-004 AC2, AC5; PREETS-TENANT-005 AC2                             | outcomes.md                   |
| SPEC-TENANT-014 | In static mode, no request ever ends as tenant not found                                                                                                                                                                                        | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5                             | outcomes.md                   |
| SPEC-TENANT-015 | A request whose selected tenant file is unreadable or malformed always ends as configuration failure                                                                                                                                            | Computation | PREETS-TENANT-004 AC6; PREETS-TENANT-005 AC5; PREETS-TENANT-006 AC4           | outcomes.md                   |
| SPEC-TENANT-016 | A request whose selected alias has a readable tenant file in a usable configuration directory always ends resolved                                                                                                                              | Computation | PREETS-TENANT-003 AC4; PREETS-TENANT-004 AC1, AC3; PREETS-TENANT-006 AC1, AC3 | outcomes.md                   |
| SPEC-TENANT-017 | In host mode, a request whose host selects an alias with no tenant file in a usable configuration directory always ends as tenant not found                                                                                                     | Computation | PREETS-TENANT-004 AC5; PREETS-TENANT-005 AC2; PREETS-TENANT-006 AC4           | outcomes.md                   |

## Limits

- **Host parsing is a rule, not a model.** rules.md states SPEC-TENANT-001, 002 and 008 as properties and named
  examples, reviewed and not tool-checked, for property tests to derive from. outcomes.md takes the alias a host
  selects as given.
- **Checks are exhaustive within scope 3.** outcomes.md says why three atoms hold every case its claims tell apart. The
  pipeline checks are over its fixed table.
- **Outcomes are not responses.** The requirements own how each resolution outcome is answered; that is not checked
  here.
- **Which configuration a resolved request carries is defined, not claimed.** outcomes.md hands over what the selected
  alias's readable tenant file holds; the `twoTenantsResolved` witness shows two tenants resolved with different
  configurations. A request that ends in a failure outcome carries no configuration: only row 7 hands one over, and
  SPEC-TENANT-003 rules out a second outcome beside a failure.
- **Not modeled:** a request getting another request's tenant, which needs two requests interleaving; interleaved
  requests for two tenants (PREETS-TENANT-003 AC1, PREETS-TENANT-004 AC1); operator edits to tenant files during a
  request; caching of tenant configuration; and checking a session's tenant against the request's tenant.
- **Data lookups are not a pipeline row.** Any data lookup is tenant-dependent, but the pipeline's handlers name only
  authenticated pages, sign-in and the tenant diagnostic view, so SPEC-TENANT-007 is checked for those three.
- **The pipeline proves order only.** Its checks show that serving needs valid system configuration and that
  tenant-dependent handlers need a resolved tenant. What makes system configuration valid is the rule SPEC-TENANT-008,
  and that each real handler accepts the evidence the table gives it is for the code to show.
- **Not covered:** the diagnostic view's availability and caching headers (PREETS-TENANT-006 AC5, AC6), secrets in
  tenant configuration (PREETS-SECURITY-001), ingress protection (PREETS-INFRA-001), and secrets typed into allowed
  text fields.
