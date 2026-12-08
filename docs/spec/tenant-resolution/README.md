# Tenant resolution

One deployment serves every tenant. Each request that needs a tenant gets exactly one, from its request host in host mode
or from the static alias in static mode, before any tenant-dependent behavior runs. When it can't, the request ends as
tenant not found, which looks like any missing page, or as a configuration failure, which is a defect for the operators
to fix. Terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md#tenants).

Actors: a request, the deployment that serves it, and the operator who maintains the tenant files and system
configuration.

## Claim map

| ID              | Claim                                                                                                                                                                                                | Shape       | Serves                                                              | Held by                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------- | ----------------------------- |
| SPEC-TENANT-002 | In static mode, every request selects the static alias, whatever its host                                                                                                                            | Computation | PREETS-TENANT-003 AC3, PREETS-TENANT-005 AC5                        | rules.md                      |
| SPEC-TENANT-003 | Every request that tenant resolution runs for has exactly one resolution outcome: resolved, tenant not found or configuration failure                                                                | Computation | PREETS-TENANT-004 AC2, AC4, AC6; PREETS-TENANT-005 AC1, AC2; design | outcomes.md                   |
| SPEC-TENANT-007 | No tenant-dependent behavior runs for a request before tenant resolution has resolved that request                                                                                                   | Order       | PREETS-TENANT-003 AC2, AC4; PREETS-TENANT-005 AC3                   | [pipeline.md](../pipeline.md) |
| SPEC-TENANT-010 | No request for tenant-independent behavior ever waits on tenant resolution                                                                                                                           | Order       | PREETS-TENANT-003 AC4                                               | [pipeline.md](../pipeline.md) |
| SPEC-TENANT-011 | A request whose selected alias has a tenant file never ends as tenant not found                                                                                                                      | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5                   | outcomes.md                   |
| SPEC-TENANT-013 | A request with a selected alias never ends as tenant not found while the configuration directory is unusable                                                                                         | Computation | PREETS-TENANT-004 AC2, AC5; PREETS-TENANT-005 AC2                   | outcomes.md                   |
| SPEC-TENANT-014 | In static mode, no request ever ends as tenant not found                                                                                                                                             | Computation | PREETS-TENANT-004 AC4, AC6; PREETS-TENANT-005 AC5                   | outcomes.md                   |
| SPEC-TENANT-018 | A request that ends as tenant not found or configuration failure never carries a tenant configuration                                                                                                | Computation | PREETS-TENANT-005 AC3; PREETS-TENANT-004 AC2, AC4–AC6               | outcomes.md                   |
| SPEC-TENANT-019 | Two request hosts that DNS treats as the same name always select the same alias, and no host ever selects an alias that is not a hostname label                                                      | Computation | PREETS-TENANT-003 AC5, design constraints                           | rules.md                      |
| SPEC-TENANT-020 | No deployment starts unless every setting its resolution mode requires is present and every setting it uses is valid, and no setting its mode does not use ever stops it from starting               | Computation | PREETS-TENANT-003 AC3, design constraints; PREETS-TENANT-004 AC2    | rules.md                      |
| SPEC-TENANT-021 | A host-mode request whose host selects no alias always ends with the same outcome whether the configuration directory is usable or not                                                               | Computation | PREETS-TENANT-005 AC1                                               | outcomes.md                   |
| SPEC-TENANT-022 | Every request that ends resolved carries tenant configuration read from a valid tenant file of its own selected alias                                                                                | Computation | PREETS-TENANT-003 AC4; PREETS-TENANT-004 AC1, AC3                   | outcomes.md                   |
| SPEC-TENANT-023 | A request whose selected alias has a valid tenant file never ends as tenant not found or configuration failure                                                                                       | Computation | PREETS-TENANT-003 AC4; PREETS-TENANT-004 AC3                        | outcomes.md                   |
| SPEC-TENANT-024 | In host mode, a request host never selects an alias other than the hostname label it carries directly in front of the base hostname, lowercased                                                      | Computation | PREETS-TENANT-003 AC1, AC5                                          | rules.md                      |
| SPEC-TENANT-025 | In host mode, every request host that is one hostname label directly in front of the base hostname selects that label, lowercased, whatever its letter case, one final dot or a port from 0 to 65535 | Computation | PREETS-TENANT-003 AC1, AC5                                          | rules.md                      |
| SPEC-TENANT-026 | In host mode with a usable configuration directory, a request whose selected alias has no tenant file never ends as configuration failure                                                            | Computation | PREETS-TENANT-005 AC1, AC2                                          | outcomes.md                   |

## Limits

- **Host parsing is a rule, not a model.** rules.md states SPEC-TENANT-002, 019, 020, 024 and 025 as properties and
  named examples, reviewed and not tool-checked, for property tests to derive from. outcomes.md takes the alias a host
  selects as given.
- **Checks are exhaustive within scope 3.** outcomes.md says why three atoms hold every case its claims tell apart.
  Requests don't interact there, so each check runs with one request. The pipeline checks are over its fixed table.
- **Outcomes are not responses.** The requirements own how each resolution outcome is answered; that is not checked
  here.
- **Not modeled:** a request getting another request's tenant, which needs two requests interleaving; interleaved
  requests for two tenants (PREETS-TENANT-003 AC1, PREETS-TENANT-004 AC1); operator edits to tenant files during a
  request; caching of tenant configuration; and checking a session's tenant against the request's tenant.
- **Data lookups are not a pipeline row.** Any data lookup is tenant-dependent, but the pipeline's handlers name only
  authenticated pages and sign-in, so SPEC-TENANT-007 is checked for those two.
- **The pipeline proves order only.** Its checks show that serving needs valid system configuration and that
  tenant-dependent handlers need a resolved tenant. What makes system configuration valid is the rule SPEC-TENANT-020,
  and that each real handler accepts the evidence the table gives it is for the code to show.
- **Not covered:** secrets in tenant configuration (PREETS-SECURITY-001), ingress protection (PREETS-INFRA-001), and
  secrets typed into allowed text fields.
