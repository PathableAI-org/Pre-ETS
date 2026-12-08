# Tenant secret rules

Which fields a valid tenant file may hold, and how a tenant names a secret it needs. Each rule has its properties in
plain words and named examples, and property tests derive from them. Each claim's sentence is in the
[claim map](README.md#claim-map).

## Permitted tenant configuration fields

The permitted fields are a closed list: a field is permitted because the list names it, never because its name or value
looks harmless. A field is named here by its meaning; the code names it as it chooses. A field joins the list only
with a reason in its last column, so a field that would hold a secret never joins it.

| Field                      | Holds                                                                          | Why it is not a secret                                          |
| -------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Display name               | The name users see for the tenant                                              | Every user of the tenant sees it                                |
| Identity provider issuer   | Where the tenant's identity provider is                                        | The identity provider publishes it                              |
| Client identifier          | The name the identity provider knows the deployment by for this tenant         | The browser sends it to the identity provider at sign-in        |
| Connection                 | Which of the identity provider's sign-in options to offer, when it has several | The browser sends it to the identity provider at sign-in        |
| Client authentication kind | Whether the identity provider needs a secret from the deployment at sign-in    | It says only whether a secret exists, not what it is            |
| Client secret lookup key   | The secret lookup key of the client secret, when the kind needs a secret       | A secret lookup key grants nothing without the secrets provider |
| Idle timeout               | The tenant's session idle timeout                                              | A duration                                                      |
| Warning lead               | How long before the idle timeout users are warned                              | A duration                                                      |

### Properties

SPEC-SECRET-001 follows from these properties:

- A valid tenant file holds only fields from the list above, each where the list puts it: the identity provider's fields
  together, the others at the top level.
- A field outside the list makes the tenant file malformed, at the top level or inside any group of fields, whatever its
  name or value, so a request that reads that tenant file ends as configuration failure rather than ignoring the field.
- Every tenant file states its client authentication kind, so a missing kind is never read as needing no secret.

SPEC-SECRET-002 follows from these properties:

- A tenant whose client authentication kind needs a secret has exactly one client secret lookup key; a tenant whose kind
  needs no secret has none, so a lookup key is never present without a use.

SPEC-SECRET-004 is a rule for the code, which relies on SPEC-TENANT-030 to keep the configuration cache to tenant
configuration read from a valid tenant file:

- Sign-in resolves a secret lookup key through the secrets provider when it needs the secret, and keeps the secret
  apart from the tenant configuration it resolved with: the secret is never added to that tenant configuration, never
  written to the configuration cache and never written to a tenant file.

### Named examples

Each example is one tenant file for `springfield`; "the base file" holds a display name, an identity provider issuer and
client identifier, and idle timeout and warning lead.

| Tenant file                                                             | Valid? | Why                                                       |
| ----------------------------------------------------------------------- | ------ | --------------------------------------------------------- |
| The base file, client authentication kind needs no secret               | Yes    | Every field is permitted                                  |
| The base file, with no client authentication kind                       | No     | A missing kind is never read as needing no secret         |
| The base file, kind needs a secret, with a client secret lookup key     | Yes    | The secret is named, not held                             |
| The base file, kind needs a secret, with no client secret lookup key    | No     | A secret the tenant needs must be named                   |
| The base file, kind needs no secret, with a client secret lookup key    | No     | A lookup key without a use                                |
| The base file, with a client secret beside its client secret lookup key | No     | A client secret is not a permitted field                  |
| The base file, with a private key among the identity provider's fields  | No     | A field outside the list is refused at any depth          |
| The base file, with an access token at the top level                    | No     | A field outside the list is refused, whatever its name    |
| The base file, with a comment field that holds nothing                  | No     | A harmless-looking field is still outside the list        |
| The base file, with the secrets provider's credentials                  | No     | The secrets provider's credentials are never a field      |
| The base file, with a display name that is a password                   | Yes    | No rule finds a secret in a permitted text field (Limits) |
