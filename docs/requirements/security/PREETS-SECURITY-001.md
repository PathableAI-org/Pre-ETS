---
id: PREETS-SECURITY-001
classifications:
  - Security
---

# Exclude secret material from tenant configuration

## Owner / responsible boundary

Tenant configuration producers and frontend configuration contract

## Description

Tenant configuration is a non-secret application configuration artifact. Secret material, such as a credential, private
key or token, must be obtained through a separate server-only mechanism. Secret material must not be included in tenant
configuration. A secret that a capability needs must be represented in on-disk tenant configuration only by a non-secret
lookup key for that secret. A vendor-agnostic server-only secrets provider must resolve that key to the secret value. A
provider credential or a resolved secret value must not be part of tenant configuration.

## Rationale

Returning complete parsed configuration is compatible with confidentiality only if the configuration contains no
credentials or secret key material. Server-only secret resolution must remain outside this configuration. Each secret a capability depends on is one more
value that could leak.

## Sources

- Decision: Maintainer approval on 2026-10-03 authorizes recording this security invariant. Maintainer approval of the review
  refinements the same day accepts the non-secret configuration invariant as a prerequisite for shipping full
  diagnostic disclosure.
- Decision: Maintainer direction on 2026-12-08 retires PREETS-TENANT-006, so this requirement no longer constrains a
  diagnostic response; the former AC 3 on full diagnostic disclosure is removed.
- Decision: Maintainer direction on 2026-10-03 resolves delivery decision B2: allow non-secret lookup keys in tenant
  files and express resolution through a vendor-agnostic server-only secrets provider. Selection and integration of
  a concrete cloud, Kubernetes, or Docker provider are deferred until cloud infrastructure work starts.
- Decision: Maintainer decision on 2026-12-12, in review of [#700](https://github.com/PathableAI-org/Pre-ETS/pull/700),
  removes the design constraint to minimize the need for secrets in capabilities that depend on tenant configuration.

## Acceptance criteria

1. Tenant configuration contains no passwords, client secrets, private keys, access tokens, or other credentials
   or secret key material.
2. Any authentication capability requiring secrets obtains them separately from the tenant configuration. Tenant
   files contain only non-secret lookup keys when secrets are needed; a vendor-agnostic server-only provider
   resolves them. Provider credentials and resolved secrets are absent from tenant configuration.

## Design constraints

- Secret references are lookup keys, not embedded secret values or access credentials.
- Keep the provider contract vendor-agnostic. Concrete provider selection and integration belong to later cloud
  infrastructure delivery; no vendor SDK, credential scheme, or key format is selected here.

## Open questions

- How will externally managed configuration producers integrate the shared schema validation, and how will
  secret material placed inside otherwise allowed text fields be controlled? The planned runtime and CI checks
  do not establish the safety of all externally supplied content.

## Related requirements

- Constrains [PREETS-TENANT-004](../tenant/PREETS-TENANT-004.md).
- Complements [PREETS-INFRA-001](../infrastructure/PREETS-INFRA-001.md); ingress protection does not establish safe content.

## Verification Plan

Semantic configuration and data-flow assessment and externally meaningful configuration validation must establish absence of secret-bearing configuration fields, separation of server-only secret resolution, and absence of synthetic resolved secrets and provider credentials in tenant configuration. Evidence must consider field meaning and nested structures rather than names alone; a separate server-only secret provider is compatible with this contract.

Fixture conformance and validator behavior do not establish safety of every externally managed or deployed configuration. Schema enforcement cannot detect every secret pasted into allowed text. Concrete provider integration remains deferred; the producer/content-control questions in Open questions limit the claim.
