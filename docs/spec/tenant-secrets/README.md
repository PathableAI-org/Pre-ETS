# Tenant secrets

Tenant configuration holds no secrets. A tenant that needs a secret, such as the client secret its identity provider
asks for at sign-in, names it in its tenant file by a secret lookup key, and the secrets provider, which only the server
reaches, resolves that key when sign-in needs the secret. Tenant resolution and the configuration cache never need a
secret, so they never hold one. Terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md#tenants).

Actors: the operator who writes tenant files and the secrets provider's entries, and the requests that resolve a tenant
and then sign in.

## Claim map

| ID              | Claim                                                                                                            | Shape       | Serves                                               | Held by                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------- | ----------------------------- |
| SPEC-SECRET-001 | A tenant file that holds a field outside the permitted tenant configuration fields, at any depth, is never valid | Computation | PREETS-SECURITY-001 AC1                              | rules.md                      |
| SPEC-SECRET-002 | Every secret a tenant needs is named in its tenant configuration by a secret lookup key, never held there        | Computation | PREETS-SECURITY-001 AC1, AC2; PREETS-SESSION-002 AC1 | rules.md                      |
| SPEC-SECRET-003 | Tenant resolution, the configuration cache included, never needs a secret                                        | Order       | PREETS-SECURITY-001 AC2                              | [pipeline.md](../pipeline.md) |

## Limits

- **The fields are rules, not a model.** rules.md states SPEC-SECRET-001 and 002 as properties, a table of the permitted
  fields and named examples, reviewed and not tool-checked, for tests of the code to derive from.
- **No check finds a secret by its content.** SPEC-SECRET-001 keeps a secret out of a field no rule permits. A secret
  typed into a permitted text field, such as a display name, or written where a secret lookup key belongs, is outside
  every check here; whether external producers of tenant files can be held to these rules is open in
  PREETS-SECURITY-001.
- **The pipeline proves order only.** SPEC-SECRET-003 shows that no stage of tenant resolution needs client
  authentication, the one piece of evidence a secret gives. That each real stage accepts only the evidence the table
  gives it is for the code to show.
- **Only sign-in is a row that needs a secret.** Any other exchange with a tenant's identity provider that needs one,
  such as renewing a session there, is not a row of the pipeline and is not checked.
- **Not covered:** what a request answers when a secret lookup key resolves to no secret, which no accepted requirement
  states; how the secrets provider stores secrets and authenticates itself, which PREETS-SECURITY-001 leaves to later
  infrastructure work; and secrets in system configuration.
- **Assumed, not modeled:** the configuration cache holds only tenant configuration read from a valid tenant file
  (SPEC-TENANT-030), so SPEC-SECRET-001 and 002 keep secrets out of it too.
